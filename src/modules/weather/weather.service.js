import { chatJson } from '../../config/llm.js';

// Open-Meteo: free, keyless, metric. 16 days is its forecast horizon.
const OPEN_METEO_URL = 'https://api.open-meteo.com/v1/forecast';
const HORIZON_DAYS = 16;
const CACHE_MS = 30 * 60 * 1000;

// ponytail: in-memory per-process cache, move to Redis if running several instances
const forecastCache = new Map(); // cityId -> { at, data }
const tipsCache = new Map(); // cityId|startDate|days -> { at, tips }

// WMO weather code -> [human label, icon key]. Icon keys are the contract
// with the frontend's icon map: clear | partly | cloudy | fog | drizzle |
// rain | heavy-rain | snow | storm.
const WMO = {
  0: ['Clear sky', 'clear'],
  1: ['Mainly clear', 'partly'],
  2: ['Partly cloudy', 'partly'],
  3: ['Overcast', 'cloudy'],
  45: ['Fog', 'fog'],
  48: ['Freezing fog', 'fog'],
  51: ['Light drizzle', 'drizzle'],
  53: ['Drizzle', 'drizzle'],
  55: ['Heavy drizzle', 'drizzle'],
  56: ['Freezing drizzle', 'drizzle'],
  57: ['Freezing drizzle', 'drizzle'],
  61: ['Light rain', 'rain'],
  63: ['Rain', 'rain'],
  65: ['Heavy rain', 'heavy-rain'],
  66: ['Freezing rain', 'rain'],
  67: ['Heavy freezing rain', 'heavy-rain'],
  71: ['Light snow', 'snow'],
  73: ['Snow', 'snow'],
  75: ['Heavy snow', 'snow'],
  77: ['Snow grains', 'snow'],
  80: ['Rain showers', 'rain'],
  81: ['Heavy showers', 'heavy-rain'],
  82: ['Violent showers', 'heavy-rain'],
  85: ['Snow showers', 'snow'],
  86: ['Heavy snow showers', 'snow'],
  95: ['Thunderstorm', 'storm'],
  96: ['Thunderstorm with hail', 'storm'],
  99: ['Thunderstorm with hail', 'storm'],
};

function describe(code) {
  const [condition, icon] = WMO[code] ?? ['Unknown', 'cloudy'];
  return { code, condition, icon };
}

/** Severe = heavy rain or thunderstorm: outdoor plans should move indoors. */
export function isSevere(day) {
  return day.icon === 'heavy-rain' || day.icon === 'storm';
}

/**
 * Current conditions + the full 16-day daily forecast for a city, cached
 * 30 minutes per city. Throws if the city has no coordinates or Open-Meteo
 * is unreachable -- callers decide whether that is fatal.
 * @param {{id: string, lat: string|null, long: string|null}} city
 */
export async function getCityForecast(city) {
  if (city.lat == null || city.long == null) {
    throw new Error(`City ${city.id} has no coordinates`);
  }
  const hit = forecastCache.get(city.id);
  if (hit && Date.now() - hit.at < CACHE_MS) return hit.data;

  const params = new URLSearchParams({
    latitude: String(city.lat),
    longitude: String(city.long),
    current: 'temperature_2m,relative_humidity_2m,apparent_temperature,is_day,precipitation,weather_code,wind_speed_10m',
    daily: 'weather_code,temperature_2m_max,temperature_2m_min,precipitation_probability_max,precipitation_sum,wind_speed_10m_max,uv_index_max,sunrise,sunset',
    timezone: 'auto',
    forecast_days: String(HORIZON_DAYS),
  });
  const res = await fetch(`${OPEN_METEO_URL}?${params}`, { signal: AbortSignal.timeout(8000) });
  if (!res.ok) throw new Error(`Open-Meteo responded ${res.status}`);
  const raw = await res.json();

  const c = raw.current;
  const current = {
    observedAt: c.time,
    tempC: c.temperature_2m,
    feelsLikeC: c.apparent_temperature,
    humidity: c.relative_humidity_2m,
    windSpeedKmh: c.wind_speed_10m,
    precipitationMm: c.precipitation,
    isDay: c.is_day === 1,
    ...describe(c.weather_code),
  };

  const d = raw.daily;
  const daily = d.time.map((date, i) => ({
    date,
    tempMinC: d.temperature_2m_min[i],
    tempMaxC: d.temperature_2m_max[i],
    precipitationChance: d.precipitation_probability_max[i],
    precipitationMm: d.precipitation_sum[i],
    windSpeedKmh: d.wind_speed_10m_max[i],
    uvIndex: d.uv_index_max[i],
    sunrise: d.sunrise[i],
    sunset: d.sunset[i],
    ...describe(d.weather_code[i]),
  }));

  const data = { timezone: raw.timezone, current, daily };
  forecastCache.set(city.id, { at: Date.now(), data });
  return data;
}

/** YYYY-MM-DD of `startDate` + `offset` days, in plain calendar arithmetic. */
export function addDays(startDate, offset) {
  const dt = new Date(`${startDate}T00:00:00Z`);
  dt.setUTCDate(dt.getUTCDate() + offset);
  return dt.toISOString().slice(0, 10);
}

/**
 * The forecast days that fall inside the trip, tagged with their trip day
 * number. Days beyond the provider horizon are simply absent.
 */
export function tripForecast(daily, startDate, days) {
  const byDate = new Map(daily.map((day) => [day.date, day]));
  const out = [];
  for (let i = 0; i < days; i++) {
    const day = byDate.get(addDays(startDate, i));
    if (day) out.push({ ...day, tripDay: i + 1 });
  }
  return out;
}

/** One line per trip day, for the itinerary agent's system prompt. */
export function summarizeForPrompt(trip) {
  return trip
    .map((d) => `Day ${d.tripDay} (${d.date}): ${d.condition}, ${Math.round(d.tempMinC)}-${Math.round(d.tempMaxC)}°C, ${d.precipitationChance ?? 0}% rain chance${isSevere(d) ? ' -- SEVERE, prefer indoor Historic/Culture attractions' : ''}`)
    .join('\n');
}

/**
 * Rule-based tips: the fallback when the LLM is unavailable, so the
 * weather widget always has something useful to say.
 */
export function ruleTips(trip) {
  const tips = [];
  const rainy = trip.filter((d) => (d.precipitationChance ?? 0) >= 50 || ['rain', 'heavy-rain', 'drizzle', 'storm'].includes(d.icon));
  if (rainy.length) tips.push({ icon: 'umbrella', text: `Rain is likely on day${rainy.length > 1 ? 's' : ''} ${rainy.map((d) => d.tripDay).join(', ')}. Pack a raincoat or umbrella and waterproof shoes.` });
  if (trip.some(isSevere)) tips.push({ icon: 'alert', text: 'Heavy rain or storms are forecast. Keep outdoor plans flexible and favour indoor sights on those days.' });
  if (trip.some((d) => d.tempMaxC >= 32)) tips.push({ icon: 'thermometer', text: 'It will be hot. Carry water, wear light cotton clothes and avoid the midday sun.' });
  if (trip.some((d) => d.tempMinC <= 15)) tips.push({ icon: 'shirt', text: 'Evenings get cool. Bring a light jacket or sweater.' });
  if (trip.some((d) => (d.uvIndex ?? 0) >= 7)) tips.push({ icon: 'sun', text: 'UV is very high. Sunscreen, sunglasses and a hat are a must.' });
  if (!tips.length) tips.push({ icon: 'sun', text: 'Pleasant weather ahead. Comfortable walking shoes and a water bottle are all you need.' });
  return tips;
}

const TIP_ICONS = ['umbrella', 'alert', 'thermometer', 'shirt', 'sun', 'wind', 'droplets', 'backpack', 'camera'];

/**
 * AI-written packing/activity tips for the trip's forecast, cached 30
 * minutes per city+window. Falls back to ruleTips on any LLM failure.
 */
export async function getWeatherTips({ city, startDate, days, trip, current }) {
  const key = `${city.id}|${startDate}|${days}`;
  const hit = tipsCache.get(key);
  if (hit && Date.now() - hit.at < CACHE_MS) return hit.tips;

  let tips;
  try {
    const out = await chatJson(
      `You are a friendly travel assistant for trips in Bangladesh. Given a live weather forecast, write 3 to 5 short, specific, practical tips for the traveller (what to pack, what to wear, when to go outdoors, what to avoid). Mention trip day numbers when a tip applies to specific days. Reply as JSON: {"tips":[{"icon":"<one of ${TIP_ICONS.join('|')}>","text":"<max 25 words>"}]}`,
      JSON.stringify({ destination: city.name, current, tripDays: trip }),
    );
    tips = (Array.isArray(out.tips) ? out.tips : [])
      .filter((t) => t && typeof t.text === 'string')
      .slice(0, 5)
      .map((t) => ({ icon: TIP_ICONS.includes(t.icon) ? t.icon : 'backpack', text: t.text }));
    if (!tips.length) throw new Error('LLM returned no tips');
  } catch (err) {
    console.error('Weather tips LLM failed, using rule-based tips:', err.message);
    tips = ruleTips(trip.length ? trip : [{ ...current, tempMinC: current.tempC, tempMaxC: current.tempC, tripDay: 1 }]);
  }

  tipsCache.set(key, { at: Date.now(), tips });
  return tips;
}
