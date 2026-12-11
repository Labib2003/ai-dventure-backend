import db from '../config/database.js';
import {
  cities,
  travelConnectors,
  hotels,
  attractions,
  attractionConnectors,
  restaurants,
  restaurantConnectors,
} from './schema/index.js';
import { config } from 'dotenv';

config();

async function seed() {
  console.log('Seeding database...');

  await db.delete(restaurantConnectors);
  await db.delete(restaurants);
  await db.delete(attractionConnectors);
  await db.delete(attractions);
  await db.delete(hotels);
  await db.delete(travelConnectors);
  await db.delete(cities);

  const cityData = await db
    .insert(cities)
    .values([
      { name: 'Dhaka', description: 'The bustling capital city of Bangladesh, known for its rich history, vibrant culture, and mouth-watering street food.', lat: 23.8103, long: 90.4125 },
      { name: "Cox's Bazar", description: 'Home to the world\'s longest natural sea beach, stretching over 120 km along the Bay of Bengal.', lat: 21.4272, long: 92.0058 },
      { name: 'Sylhet', description: 'Famous for its lush tea gardens, rolling hills, and the spiritual shrine of Hazrat Shah Jalal.', lat: 24.8949, long: 91.8687 },
      { name: 'Bandarban', description: 'A hill district offering breathtaking mountain views, indigenous culture, and trekking adventures.', lat: 22.1953, long: 92.2184 },
      { name: 'Rangamati', description: 'A scenic lake town in the Chittagong Hill Tracts, known for its picturesque landscapes and tribal heritage.', lat: 22.6533, long: 92.1789 },
    ])
    .returning();

  const cityMap = {};
  for (const c of cityData) {
    cityMap[c.name] = c.id;
  }

  // Complete travel-connector graph — all 10 pairs across the 5 cities, so
  // every start/destination combination the search form allows passes the
  // itinerary preconditions check (connector lookup is direction-agnostic).
  await db.insert(travelConnectors).values([
    { city1Id: cityMap['Dhaka'], city2Id: cityMap["Cox's Bazar"], mode: 'Bus', timeInMinutes: 360 },
    { city1Id: cityMap['Dhaka'], city2Id: cityMap['Sylhet'], mode: 'Bus', timeInMinutes: 300 },
    { city1Id: cityMap['Dhaka'], city2Id: cityMap['Bandarban'], mode: 'Bus', timeInMinutes: 420 },
    { city1Id: cityMap['Dhaka'], city2Id: cityMap['Rangamati'], mode: 'Bus', timeInMinutes: 360 },
    { city1Id: cityMap["Cox's Bazar"], city2Id: cityMap['Bandarban'], mode: 'Car', timeInMinutes: 120 },
    { city1Id: cityMap['Sylhet'], city2Id: cityMap['Bandarban'], mode: 'Boat', timeInMinutes: 180 },
    { city1Id: cityMap['Rangamati'], city2Id: cityMap['Bandarban'], mode: 'Car', timeInMinutes: 90 },
    { city1Id: cityMap["Cox's Bazar"], city2Id: cityMap['Sylhet'], mode: 'Bus', timeInMinutes: 480 },
    { city1Id: cityMap["Cox's Bazar"], city2Id: cityMap['Rangamati'], mode: 'Car', timeInMinutes: 240 },
    { city1Id: cityMap['Sylhet'], city2Id: cityMap['Rangamati'], mode: 'Car', timeInMinutes: 300 },
  ]);

  const hotelData = await db
    .insert(hotels)
    .values([
      // Dhaka
      { cityId: cityMap['Dhaka'], name: 'Hotel Pan Pacific Sonargaon', category: 'Luxury', price: 12000, suggestedFor: ['urban', 'luxury', 'rooftop', 'culture', 'historic'], notSuggestedFor: ['nature', 'beach'] },
      { cityId: cityMap['Dhaka'], name: 'The Westin Dhaka', category: 'Luxury', price: 15000, suggestedFor: ['urban', 'luxury', 'romantic', 'rooftop'], notSuggestedFor: ['adventure', 'beach'] },
      { cityId: cityMap['Dhaka'], name: 'Shuktara Bed & Breakfast', category: 'Standard', price: 3000, suggestedFor: ['culture', 'historic', 'family', 'urban'], notSuggestedFor: ['luxury', 'rooftop'] },
      // Cox's Bazar
      { cityId: cityMap["Cox's Bazar"], name: 'Sayeman Beach Resort', category: 'Premium', price: 8000, suggestedFor: ['beach', 'nature', 'romantic', 'luxury'], notSuggestedFor: ['urban'] },
      { cityId: cityMap["Cox's Bazar"], name: 'Seagull Hotel', category: 'Standard', price: 4000, suggestedFor: ['beach', 'family', 'rooftop'], notSuggestedFor: ['luxury'] },
      { cityId: cityMap["Cox's Bazar"], name: 'Ocean Paradise Hotel', category: 'Premium', price: 7000, suggestedFor: ['beach', 'romantic', 'view'], notSuggestedFor: ['adventure'] },
      // Sylhet
      { cityId: cityMap['Sylhet'], name: 'Grand Sultan Tea Resort', category: 'Luxury', price: 10000, suggestedFor: ['nature', 'luxury', 'romantic', 'view'], notSuggestedFor: ['urban', 'beach'] },
      { cityId: cityMap['Sylhet'], name: 'Rose View Hotel', category: 'Standard', price: 3500, suggestedFor: ['culture', 'family', 'nature'], notSuggestedFor: ['luxury'] },
      // Bandarban
      { cityId: cityMap['Bandarban'], name: 'Hill View Guest House', category: 'Budget', price: 1500, suggestedFor: ['adventure', 'nature', 'view'], notSuggestedFor: ['luxury', 'romantic'] },
      { cityId: cityMap['Bandarban'], name: 'Chimbuk Hill Resort', category: 'Standard', price: 3000, suggestedFor: ['adventure', 'nature', 'family'], notSuggestedFor: ['urban', 'beach'] },
      { cityId: cityMap['Bandarban'], name: 'Sairu Hill Resort', category: 'Premium', price: 6000, suggestedFor: ['adventure', 'luxury', 'view', 'romantic'], notSuggestedFor: ['urban', 'beach'] },
      // Rangamati
      { cityId: cityMap['Rangamati'], name: 'Parjatan Holiday Complex', category: 'Standard', price: 2500, suggestedFor: ['nature', 'family', 'view', 'romantic'], notSuggestedFor: ['luxury'] },
      { cityId: cityMap['Rangamati'], name: 'Hotel Green Castle', category: 'Budget', price: 1800, suggestedFor: ['nature', 'adventure'], notSuggestedFor: ['luxury', 'romantic'] },
      { cityId: cityMap['Rangamati'], name: 'Lake Vista Resort', category: 'Premium', price: 5500, suggestedFor: ['nature', 'romantic', 'luxury', 'view'], notSuggestedFor: ['urban', 'beach'] },
    ])
    .returning();

  const attractionData = await db
    .insert(attractions)
    .values([
      // Dhaka
      { cityId: cityMap['Dhaka'], name: 'Lalbagh Fort', description: 'An incomplete Mughal fort complex with beautiful gardens and historical architecture.', lat: 23.7193, long: 90.3884, category: 'Historic', rating: 4.2, openingHours: '09:00-17:00', entryFee: 200, duration: '1-2 hours', imageUrl: 'https://example.com/lalbagh.jpg', suggestedFor: ['historic', 'culture', 'urban'], notSuggestedFor: ['beach', 'nature'] },
      { cityId: cityMap['Dhaka'], name: 'Ahsan Manzil', description: 'The Pink Palace, a stunning riverside residence of the Dhaka Nawab family.', lat: 23.7081, long: 90.4081, category: 'Historic', rating: 4.3, openingHours: '09:00-17:00', entryFee: 150, duration: '1-2 hours', imageUrl: 'https://example.com/ahsan.jpg', suggestedFor: ['historic', 'culture', 'romantic'], notSuggestedFor: ['adventure', 'beach'] },
      { cityId: cityMap['Dhaka'], name: 'Dhakeshwari Temple', description: 'The national temple of Bangladesh, a centuries-old center of worship and architecture.', lat: 23.7250, long: 90.3654, category: 'Culture', rating: 4.1, openingHours: '08:00-18:00', entryFee: 50, duration: '1 hour', imageUrl: 'https://example.com/dhakeshwari.jpg', suggestedFor: ['culture', 'historic', 'urban'], notSuggestedFor: ['beach'] },
      // Cox's Bazar
      { cityId: cityMap["Cox's Bazar"], name: 'Cox\'s Bazar Beach', description: 'The world\'s longest natural sea beach, perfect for sunset views and swimming.', lat: 21.4272, long: 91.9711, category: 'Beach', rating: 4.6, openingHours: '00:00-23:59', entryFee: 0, duration: 'Full day', imageUrl: 'https://example.com/coxbeach.jpg', suggestedFor: ['beach', 'nature', 'romantic', 'view'], notSuggestedFor: ['urban'] },
      { cityId: cityMap["Cox's Bazar"], name: 'Himchari National Park', description: 'A lush national park with waterfalls, wildlife, and panoramic sea views.', lat: 21.3500, long: 92.0167, category: 'Nature', rating: 4.4, openingHours: '08:00-18:00', entryFee: 100, duration: '2-3 hours', imageUrl: 'https://example.com/himchari.jpg', suggestedFor: ['nature', 'adventure', 'view'], notSuggestedFor: ['luxury'] },
      // Sylhet
      { cityId: cityMap['Sylhet'], name: 'Ratargul Swamp Forest', description: 'A unique freshwater swamp forest accessible by boat, teeming with wildlife.', lat: 25.0333, long: 91.9500, category: 'Nature', rating: 4.5, openingHours: '08:00-17:00', entryFee: 150, duration: '2-3 hours', imageUrl: 'https://example.com/ratargul.jpg', suggestedFor: ['nature', 'adventure'], notSuggestedFor: ['urban', 'luxury'] },
      { cityId: cityMap['Sylhet'], name: 'Jaflong', description: 'A scenic area with crystal-clear rivers and views of the Khasi Hills.', lat: 25.1667, long: 92.0167, category: 'Nature', rating: 4.3, openingHours: '06:00-18:00', entryFee: 50, duration: '3-4 hours', imageUrl: 'https://example.com/jaflong.jpg', suggestedFor: ['nature', 'view', 'adventure'], notSuggestedFor: ['urban'] },
      { cityId: cityMap['Sylhet'], name: 'Shah Jalal Mazar', description: 'The revered shrine of Hazrat Shah Jalal, a spiritual and cultural landmark.', lat: 24.8975, long: 91.8683, category: 'Culture', rating: 4.5, openingHours: '00:00-23:59', entryFee: 0, duration: '1 hour', imageUrl: 'https://example.com/shahjalal.jpg', suggestedFor: ['culture', 'historic'], notSuggestedFor: ['adventure'] },
      // Bandarban
      { cityId: cityMap['Bandarban'], name: 'Nilgiri', description: 'One of the highest peaks in Bangladesh offering stunning sunrise views.', lat: 21.8333, long: 92.3667, category: 'Adventure', rating: 4.7, openingHours: '06:00-17:00', entryFee: 100, duration: 'Half day', imageUrl: 'https://example.com/nilgiri.jpg', suggestedFor: ['adventure', 'nature', 'view'], notSuggestedFor: ['urban', 'luxury'] },
      { cityId: cityMap['Bandarban'], name: 'Boga Lake', description: 'A mystical lake nestled in the hills, popular for trekking and camping.', lat: 21.9333, long: 92.5833, category: 'Adventure', rating: 4.6, openingHours: '06:00-17:00', entryFee: 50, duration: 'Full day', imageUrl: 'https://example.com/boga.jpg', suggestedFor: ['adventure', 'nature', 'romantic'], notSuggestedFor: ['urban'] },
      { cityId: cityMap['Bandarban'], name: 'Rajvihar Buddhist Temple', description: 'A golden Buddhist temple perched on a hill, revered by the local Marma community.', lat: 22.1953, long: 92.2183, category: 'Culture', rating: 4.0, openingHours: '08:00-18:00', entryFee: 20, duration: '1 hour', imageUrl: 'https://example.com/rajvihar.jpg', suggestedFor: ['culture', 'historic', 'view'], notSuggestedFor: [] },
      // Rangamati
      { cityId: cityMap['Rangamati'], name: 'Kaptai Lake', description: 'Bangladesh\'s largest man-made lake, ideal for boat rides and scenic views.', lat: 22.5000, long: 92.2167, category: 'Nature', rating: 4.4, openingHours: '06:00-18:00', entryFee: 50, duration: '3-4 hours', imageUrl: 'https://example.com/kaptai.jpg', suggestedFor: ['nature', 'view', 'romantic'], notSuggestedFor: ['urban'] },
      { cityId: cityMap['Rangamati'], name: 'Hanging Bridge', description: 'A pedestrian suspension bridge offering panoramic lake and hillside views.', lat: 22.6500, long: 92.1833, category: 'Adventure', rating: 4.2, openingHours: '08:00-20:00', entryFee: 20, duration: '30 min', imageUrl: 'https://example.com/hanging.jpg', suggestedFor: ['adventure', 'view', 'family'], notSuggestedFor: ['luxury'] },
    ])
    .returning();

  const restaurantData = await db
    .insert(restaurants)
    .values([
      // Dhaka
      { cityId: cityMap['Dhaka'], name: 'Kacchi Bhai', description: 'Beloved local chain serving traditional Dhaka-style kacchi biryani.', priceTier: 'Standard', rating: 4.3, openingHours: '12:00-23:00', imageUrl: 'https://example.com/kacchibhai.jpg', suggestedFor: ['culture', 'historic', 'family'], notSuggestedFor: ['luxury'] },
      { cityId: cityMap['Dhaka'], name: 'Spitfire Grill', description: 'Rooftop grill house with skyline views over the city.', priceTier: 'Premium', rating: 4.4, openingHours: '17:00-23:30', imageUrl: 'https://example.com/spitfire.jpg', suggestedFor: ['urban', 'rooftop', 'romantic'], notSuggestedFor: [] },
      { cityId: cityMap['Dhaka'], name: 'La Cuisine Dhaka', description: 'Upscale fine dining with a continental and local fusion menu.', priceTier: 'Luxury', rating: 4.6, openingHours: '12:00-22:30', imageUrl: 'https://example.com/lacuisine.jpg', suggestedFor: ['luxury', 'romantic', 'urban'], notSuggestedFor: ['family'] },
      // Cox's Bazar
      { cityId: cityMap["Cox's Bazar"], name: 'Sea Pearl Seafood', description: 'Casual beachside shack serving fresh catch of the day.', priceTier: 'Standard', rating: 4.2, openingHours: '11:00-22:00', imageUrl: 'https://example.com/seapearl.jpg', suggestedFor: ['beach', 'family'], notSuggestedFor: ['luxury'] },
      { cityId: cityMap["Cox's Bazar"], name: 'Ocean View Grill', description: 'Beachfront dining with panoramic sunset views over the Bay of Bengal.', priceTier: 'Premium', rating: 4.5, openingHours: '12:00-23:00', imageUrl: 'https://example.com/oceanview.jpg', suggestedFor: ['beach', 'romantic', 'view'], notSuggestedFor: [] },
      { cityId: cityMap["Cox's Bazar"], name: 'The Cox Rooftop Lounge', description: 'Luxury rooftop lounge and dining overlooking the sea.', priceTier: 'Luxury', rating: 4.7, openingHours: '17:00-00:00', imageUrl: 'https://example.com/coxrooftop.jpg', suggestedFor: ['luxury', 'rooftop', 'romantic', 'beach'], notSuggestedFor: ['family'] },
      // Sylhet
      { cityId: cityMap['Sylhet'], name: 'Panshi Restaurant', description: 'Long-running local favorite serving authentic Sylheti cuisine.', priceTier: 'Standard', rating: 4.1, openingHours: '11:00-22:00', imageUrl: 'https://example.com/panshi.jpg', suggestedFor: ['culture', 'family'], notSuggestedFor: ['luxury'] },
      { cityId: cityMap['Sylhet'], name: 'Tea Garden Bistro', description: 'Scenic bistro overlooking rolling tea estates.', priceTier: 'Premium', rating: 4.4, openingHours: '10:00-21:00', imageUrl: 'https://example.com/teagarden.jpg', suggestedFor: ['nature', 'romantic', 'view'], notSuggestedFor: [] },
      { cityId: cityMap['Sylhet'], name: 'Grand Sultan Fine Dining', description: 'Resort fine dining with a curated tasting menu.', priceTier: 'Luxury', rating: 4.6, openingHours: '12:00-22:30', imageUrl: 'https://example.com/grandsultandining.jpg', suggestedFor: ['luxury', 'romantic', 'nature'], notSuggestedFor: ['family'] },
      // Bandarban
      { cityId: cityMap['Bandarban'], name: 'Hillside Diner', description: 'No-frills local diner serving hearty hill-country dishes.', priceTier: 'Standard', rating: 4.0, openingHours: '08:00-21:00', imageUrl: 'https://example.com/hillsidediner.jpg', suggestedFor: ['adventure', 'family'], notSuggestedFor: ['luxury'] },
      { cityId: cityMap['Bandarban'], name: 'Nilgiri View Restaurant', description: 'Mountain-view restaurant perched near the Nilgiri ridge.', priceTier: 'Premium', rating: 4.3, openingHours: '08:00-21:00', imageUrl: 'https://example.com/nilgiriview.jpg', suggestedFor: ['nature', 'view', 'adventure'], notSuggestedFor: [] },
      { cityId: cityMap['Bandarban'], name: 'Cloud Nine Dining', description: 'Upscale resort dining with sweeping valley views.', priceTier: 'Luxury', rating: 4.5, openingHours: '12:00-22:00', imageUrl: 'https://example.com/cloudnine.jpg', suggestedFor: ['luxury', 'view', 'romantic'], notSuggestedFor: ['family'] },
      // Rangamati
      { cityId: cityMap['Rangamati'], name: 'Lake Shore Eatery', description: 'Casual lakeside eatery serving local tribal-inspired dishes.', priceTier: 'Standard', rating: 4.1, openingHours: '10:00-21:00', imageUrl: 'https://example.com/lakeshore.jpg', suggestedFor: ['nature', 'family'], notSuggestedFor: ['luxury'] },
      { cityId: cityMap['Rangamati'], name: 'Kaptai Lakeview Restaurant', description: 'Dining deck overlooking Kaptai Lake, popular at sunset.', priceTier: 'Premium', rating: 4.4, openingHours: '11:00-22:00', imageUrl: 'https://example.com/kaptailakeview.jpg', suggestedFor: ['nature', 'view', 'romantic'], notSuggestedFor: [] },
      { cityId: cityMap['Rangamati'], name: 'Rangamati Fine Dine', description: 'The town\'s most upscale dining room, known for its lake-view terrace.', priceTier: 'Luxury', rating: 4.6, openingHours: '12:00-22:30', imageUrl: 'https://example.com/rangamatifinedine.jpg', suggestedFor: ['luxury', 'romantic', 'view'], notSuggestedFor: ['family'] },
    ])
    .returning();

  const hotelMap = {};
  for (const h of hotelData) {
    hotelMap[h.name] = h.id;
  }
  const attractionMap = {};
  for (const a of attractionData) {
    attractionMap[a.name] = a.id;
  }
  const restaurantMap = {};
  for (const r of restaurantData) {
    restaurantMap[r.name] = r.id;
  }

  await db.insert(attractionConnectors).values([
    { hotelId: hotelMap['Sayeman Beach Resort'], attractionId: attractionMap["Cox's Bazar Beach"], mode: 'Walk', time: 5 },
    { hotelId: hotelMap['Sayeman Beach Resort'], attractionId: attractionMap['Himchari National Park'], mode: 'Car', time: 15 },
    { hotelId: hotelMap['Seagull Hotel'], attractionId: attractionMap["Cox's Bazar Beach"], mode: 'Walk', time: 2 },
    { hotelId: hotelMap['Ocean Paradise Hotel'], attractionId: attractionMap["Cox's Bazar Beach"], mode: 'Walk', time: 3 },
    { hotelId: hotelMap['Grand Sultan Tea Resort'], attractionId: attractionMap['Ratargul Swamp Forest'], mode: 'Car', time: 60 },
    { hotelId: hotelMap['Grand Sultan Tea Resort'], attractionId: attractionMap['Jaflong'], mode: 'Car', time: 90 },
    { hotelId: hotelMap['Grand Sultan Tea Resort'], attractionId: attractionMap['Shah Jalal Mazar'], mode: 'Car', time: 45 },
    { hotelId: hotelMap['Rose View Hotel'], attractionId: attractionMap['Ratargul Swamp Forest'], mode: 'Car', time: 50 },
    { hotelId: hotelMap['Rose View Hotel'], attractionId: attractionMap['Shah Jalal Mazar'], mode: 'Car', time: 20 },
    { hotelId: hotelMap['Hill View Guest House'], attractionId: attractionMap['Nilgiri'], mode: 'Car', time: 30 },
    { hotelId: hotelMap['Hill View Guest House'], attractionId: attractionMap['Boga Lake'], mode: 'Car', time: 60 },
    { hotelId: hotelMap['Chimbuk Hill Resort'], attractionId: attractionMap['Nilgiri'], mode: 'Car', time: 20 },
    { hotelId: hotelMap['Sairu Hill Resort'], attractionId: attractionMap['Nilgiri'], mode: 'Car', time: 25 },
    { hotelId: hotelMap['Sairu Hill Resort'], attractionId: attractionMap['Rajvihar Buddhist Temple'], mode: 'Walk', time: 10 },
    { hotelId: hotelMap['Parjatan Holiday Complex'], attractionId: attractionMap['Kaptai Lake'], mode: 'Walk', time: 10 },
    { hotelId: hotelMap['Parjatan Holiday Complex'], attractionId: attractionMap['Hanging Bridge'], mode: 'Car', time: 15 },
    { hotelId: hotelMap['Hotel Green Castle'], attractionId: attractionMap['Kaptai Lake'], mode: 'Car', time: 5 },
    { hotelId: hotelMap['Lake Vista Resort'], attractionId: attractionMap['Kaptai Lake'], mode: 'Walk', time: 8 },
    { hotelId: hotelMap['Lake Vista Resort'], attractionId: attractionMap['Hanging Bridge'], mode: 'Car', time: 12 },
    { hotelId: hotelMap['Hotel Pan Pacific Sonargaon'], attractionId: attractionMap['Lalbagh Fort'], mode: 'Car', time: 20 },
    { hotelId: hotelMap['Hotel Pan Pacific Sonargaon'], attractionId: attractionMap['Ahsan Manzil'], mode: 'Car', time: 15 },
    { hotelId: hotelMap['Hotel Pan Pacific Sonargaon'], attractionId: attractionMap['Dhakeshwari Temple'], mode: 'Car', time: 18 },
    { hotelId: hotelMap['The Westin Dhaka'], attractionId: attractionMap['Ahsan Manzil'], mode: 'Car', time: 18 },
    { hotelId: hotelMap['Shuktara Bed & Breakfast'], attractionId: attractionMap['Lalbagh Fort'], mode: 'Walk', time: 12 },
    { hotelId: hotelMap['Shuktara Bed & Breakfast'], attractionId: attractionMap['Dhakeshwari Temple'], mode: 'Walk', time: 10 },
  ]);

  // Restaurant connectors — structural mirror of attractionConnectors,
  // covering every hotel/restaurant pair within a city so a hotel choice
  // never leaves the destination without a nearby dining option.
  await db.insert(restaurantConnectors).values([
    // Dhaka
    { hotelId: hotelMap['Hotel Pan Pacific Sonargaon'], restaurantId: restaurantMap['Kacchi Bhai'], mode: 'Car', time: 12 },
    { hotelId: hotelMap['Hotel Pan Pacific Sonargaon'], restaurantId: restaurantMap['Spitfire Grill'], mode: 'Car', time: 8 },
    { hotelId: hotelMap['Hotel Pan Pacific Sonargaon'], restaurantId: restaurantMap['La Cuisine Dhaka'], mode: 'Car', time: 10 },
    { hotelId: hotelMap['The Westin Dhaka'], restaurantId: restaurantMap['Kacchi Bhai'], mode: 'Car', time: 15 },
    { hotelId: hotelMap['The Westin Dhaka'], restaurantId: restaurantMap['Spitfire Grill'], mode: 'Walk', time: 6 },
    { hotelId: hotelMap['The Westin Dhaka'], restaurantId: restaurantMap['La Cuisine Dhaka'], mode: 'Walk', time: 5 },
    { hotelId: hotelMap['Shuktara Bed & Breakfast'], restaurantId: restaurantMap['Kacchi Bhai'], mode: 'Walk', time: 8 },
    { hotelId: hotelMap['Shuktara Bed & Breakfast'], restaurantId: restaurantMap['Spitfire Grill'], mode: 'Car', time: 18 },
    { hotelId: hotelMap['Shuktara Bed & Breakfast'], restaurantId: restaurantMap['La Cuisine Dhaka'], mode: 'Car', time: 20 },
    // Cox's Bazar
    { hotelId: hotelMap['Sayeman Beach Resort'], restaurantId: restaurantMap['Sea Pearl Seafood'], mode: 'Walk', time: 4 },
    { hotelId: hotelMap['Sayeman Beach Resort'], restaurantId: restaurantMap['Ocean View Grill'], mode: 'Walk', time: 6 },
    { hotelId: hotelMap['Sayeman Beach Resort'], restaurantId: restaurantMap['The Cox Rooftop Lounge'], mode: 'Car', time: 10 },
    { hotelId: hotelMap['Seagull Hotel'], restaurantId: restaurantMap['Sea Pearl Seafood'], mode: 'Walk', time: 2 },
    { hotelId: hotelMap['Seagull Hotel'], restaurantId: restaurantMap['Ocean View Grill'], mode: 'Walk', time: 8 },
    { hotelId: hotelMap['Seagull Hotel'], restaurantId: restaurantMap['The Cox Rooftop Lounge'], mode: 'Car', time: 12 },
    { hotelId: hotelMap['Ocean Paradise Hotel'], restaurantId: restaurantMap['Sea Pearl Seafood'], mode: 'Walk', time: 5 },
    { hotelId: hotelMap['Ocean Paradise Hotel'], restaurantId: restaurantMap['Ocean View Grill'], mode: 'Walk', time: 3 },
    { hotelId: hotelMap['Ocean Paradise Hotel'], restaurantId: restaurantMap['The Cox Rooftop Lounge'], mode: 'Car', time: 9 },
    // Sylhet
    { hotelId: hotelMap['Grand Sultan Tea Resort'], restaurantId: restaurantMap['Panshi Restaurant'], mode: 'Car', time: 35 },
    { hotelId: hotelMap['Grand Sultan Tea Resort'], restaurantId: restaurantMap['Tea Garden Bistro'], mode: 'Walk', time: 10 },
    { hotelId: hotelMap['Grand Sultan Tea Resort'], restaurantId: restaurantMap['Grand Sultan Fine Dining'], mode: 'Walk', time: 2 },
    { hotelId: hotelMap['Rose View Hotel'], restaurantId: restaurantMap['Panshi Restaurant'], mode: 'Walk', time: 6 },
    { hotelId: hotelMap['Rose View Hotel'], restaurantId: restaurantMap['Tea Garden Bistro'], mode: 'Car', time: 30 },
    { hotelId: hotelMap['Rose View Hotel'], restaurantId: restaurantMap['Grand Sultan Fine Dining'], mode: 'Car', time: 32 },
    // Bandarban
    { hotelId: hotelMap['Hill View Guest House'], restaurantId: restaurantMap['Hillside Diner'], mode: 'Walk', time: 5 },
    { hotelId: hotelMap['Hill View Guest House'], restaurantId: restaurantMap['Nilgiri View Restaurant'], mode: 'Car', time: 25 },
    { hotelId: hotelMap['Hill View Guest House'], restaurantId: restaurantMap['Cloud Nine Dining'], mode: 'Car', time: 22 },
    { hotelId: hotelMap['Chimbuk Hill Resort'], restaurantId: restaurantMap['Hillside Diner'], mode: 'Walk', time: 7 },
    { hotelId: hotelMap['Chimbuk Hill Resort'], restaurantId: restaurantMap['Nilgiri View Restaurant'], mode: 'Car', time: 15 },
    { hotelId: hotelMap['Chimbuk Hill Resort'], restaurantId: restaurantMap['Cloud Nine Dining'], mode: 'Car', time: 18 },
    { hotelId: hotelMap['Sairu Hill Resort'], restaurantId: restaurantMap['Hillside Diner'], mode: 'Car', time: 10 },
    { hotelId: hotelMap['Sairu Hill Resort'], restaurantId: restaurantMap['Nilgiri View Restaurant'], mode: 'Walk', time: 8 },
    { hotelId: hotelMap['Sairu Hill Resort'], restaurantId: restaurantMap['Cloud Nine Dining'], mode: 'Walk', time: 4 },
    // Rangamati
    { hotelId: hotelMap['Parjatan Holiday Complex'], restaurantId: restaurantMap['Lake Shore Eatery'], mode: 'Walk', time: 5 },
    { hotelId: hotelMap['Parjatan Holiday Complex'], restaurantId: restaurantMap['Kaptai Lakeview Restaurant'], mode: 'Walk', time: 9 },
    { hotelId: hotelMap['Parjatan Holiday Complex'], restaurantId: restaurantMap['Rangamati Fine Dine'], mode: 'Car', time: 14 },
    { hotelId: hotelMap['Hotel Green Castle'], restaurantId: restaurantMap['Lake Shore Eatery'], mode: 'Walk', time: 3 },
    { hotelId: hotelMap['Hotel Green Castle'], restaurantId: restaurantMap['Kaptai Lakeview Restaurant'], mode: 'Car', time: 12 },
    { hotelId: hotelMap['Hotel Green Castle'], restaurantId: restaurantMap['Rangamati Fine Dine'], mode: 'Car', time: 16 },
    { hotelId: hotelMap['Lake Vista Resort'], restaurantId: restaurantMap['Lake Shore Eatery'], mode: 'Walk', time: 6 },
    { hotelId: hotelMap['Lake Vista Resort'], restaurantId: restaurantMap['Kaptai Lakeview Restaurant'], mode: 'Walk', time: 4 },
    { hotelId: hotelMap['Lake Vista Resort'], restaurantId: restaurantMap['Rangamati Fine Dine'], mode: 'Walk', time: 7 },
  ]);

  console.log('Seed complete!');
  process.exit(0);
}

seed().catch((err) => {
  console.error('Seed failed:', err);
  process.exit(1);
});
