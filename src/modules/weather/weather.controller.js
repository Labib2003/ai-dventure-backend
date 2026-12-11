import db from '../../config/database.js';
import { cities } from '../../db/schema/index.js';
import { eq } from 'drizzle-orm';
import { getCityForecast, tripForecast, getWeatherTips } from './weather.service.js';

const DATE_RE = /^\d{4}-\d{2}-\d{2}$/;

export const weatherController = {
  /**
   * GET /api/weather?cityId=&startDate=YYYY-MM-DD&days=N -- public.
   * Live current conditions, the forecast for the trip's days (only those
   * inside the 16-day horizon), and AI-written tips for that forecast.
   */
  async get(req, res, next) {
    try {
      const { cityId, startDate } = req.query;
      const days = Math.min(30, Math.max(1, parseInt(req.query.days, 10) || 1));
      if (!cityId) return res.status(400).json({ error: 'cityId is required' });
      if (startDate && !DATE_RE.test(startDate)) {
        return res.status(400).json({ error: 'startDate must be YYYY-MM-DD' });
      }

      const [city] = await db.select().from(cities).where(eq(cities.id, cityId)).limit(1);
      if (!city) return res.status(404).json({ error: 'City not found' });
      if (city.lat == null || city.long == null) {
        return res.status(404).json({ error: `No coordinates set for ${city.name}, so weather is unavailable` });
      }

      let forecast;
      try {
        forecast = await getCityForecast(city);
      } catch (err) {
        console.error('Weather provider error:', err.message);
        return res.status(502).json({ error: 'Weather service is temporarily unavailable' });
      }

      // Default to "today" in the destination's own timezone.
      const start = startDate || forecast.daily[0].date;
      const trip = tripForecast(forecast.daily, start, days);
      const tips = await getWeatherTips({ city, startDate: start, days, trip, current: forecast.current });

      res.json({
        city: { id: city.id, name: city.name },
        timezone: forecast.timezone,
        startDate: start,
        current: forecast.current,
        forecast: trip,
        missingDays: days - trip.length,
        tips,
      });
    } catch (err) {
      next(err);
    }
  },
};
