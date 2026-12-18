// Imports seed-data-template.xlsx (repo root by default, or pass a path) into the database.
// Destructive: clears all reference data (not users) first, like seed.js.
import path from 'node:path';
import XLSX from 'xlsx';
import { config } from 'dotenv';
import db from '../config/database.js';
import {
  cities, travelConnectors, hotels, attractions, attractionConnectors, restaurants, restaurantConnectors,
} from './schema/index.js';

config();

const file = path.resolve(process.argv[2] ?? '../seed-data-template.xlsx');
const wb = XLSX.readFile(file);
const sheet = (name) =>
  XLSX.utils.sheet_to_json(wb.Sheets[name], { header: 1, defval: null }).slice(1).filter((r) => r[0] !== null);
const tags = (v) => (v ? String(v).split(',').map((t) => t.trim()).filter(Boolean) : []);
const num = (v) => (v === null || v === '' ? null : Number(v));

await db.delete(restaurantConnectors);
await db.delete(attractionConnectors);
await db.delete(restaurants);
await db.delete(attractions);
await db.delete(hotels);
await db.delete(travelConnectors);
await db.delete(cities);

const cityRows = await db.insert(cities).values(
  sheet('Cities').map((r) => ({ name: r[0], description: r[1], lat: num(r[2]), long: num(r[3]), imageUrl: r[4] || null })),
).returning();
const cityId = Object.fromEntries(cityRows.map((c) => [c.name, c.id]));
const need = (map, key, what) => {
  if (!map[key]) throw new Error(`Unknown ${what}: ${key}`);
  return map[key];
};

await db.insert(travelConnectors).values(
  sheet('TravelConnectors').map((r) => ({
    city1Id: need(cityId, r[0], 'city'), city2Id: need(cityId, r[1], 'city'), mode: r[2], timeInMinutes: num(r[3]),
  })),
);

const hotelRows = await db.insert(hotels).values(
  sheet('Hotels').map((r) => ({
    cityId: need(cityId, r[0], 'city'), name: r[1], category: r[2], price: num(r[3]), description: r[4],
    lat: num(r[5]), long: num(r[6]), imageUrl: r[7] || null, suggestedFor: tags(r[8]), notSuggestedFor: tags(r[9]),
  })),
).returning();

const attractionRows = await db.insert(attractions).values(
  sheet('Attractions').map((r) => ({
    cityId: need(cityId, r[0], 'city'), name: r[1], description: r[2], lat: num(r[3]), long: num(r[4]), category: r[5],
    rating: num(r[6]), openingHours: r[7], entryFee: num(r[8]), duration: r[9], imageUrl: r[10] ?? '',
    suggestedFor: tags(r[11]), notSuggestedFor: tags(r[12]),
  })),
).returning();

const restaurantRows = await db.insert(restaurants).values(
  sheet('Restaurants').map((r) => ({
    cityId: need(cityId, r[0], 'city'), name: r[1], description: r[2], priceTier: r[3], rating: num(r[4]),
    openingHours: r[5], imageUrl: r[6] ?? '', lat: num(r[7]), long: num(r[8]), suggestedFor: tags(r[9]), notSuggestedFor: tags(r[10]),
  })),
).returning();

const hotelId = Object.fromEntries(hotelRows.map((h) => [h.name, h.id]));
const attractionId = Object.fromEntries(attractionRows.map((a) => [a.name, a.id]));
const restaurantId = Object.fromEntries(restaurantRows.map((x) => [x.name, x.id]));

await db.insert(attractionConnectors).values(
  sheet('AttractionConnectors').map((r) => ({
    hotelId: need(hotelId, r[0], 'hotel'), attractionId: need(attractionId, r[1], 'attraction'), mode: r[2], time: num(r[3]),
  })),
);
await db.insert(restaurantConnectors).values(
  sheet('RestaurantConnectors').map((r) => ({
    hotelId: need(hotelId, r[0], 'hotel'), restaurantId: need(restaurantId, r[1], 'restaurant'), mode: r[2], time: num(r[3]),
  })),
);

console.log(`Imported from ${file}:`, {
  cities: cityRows.length, hotels: hotelRows.length, attractions: attractionRows.length, restaurants: restaurantRows.length,
});
process.exit(0);
