import db from '../../config/database.js';
import { restaurants, cities } from '../../db/schema/index.js';
import { eq, ilike, asc, and, count } from 'drizzle-orm';
import { toNum, orNull } from '../../utils/coords.js';

function mapRestaurant(row) {
  return {
    id: row.id,
    cityId: row.cityId,
    city: row.city,
    name: row.name,
    description: row.description,
    priceTier: row.priceTier,
    rating: Number(row.rating),
    openingHours: row.openingHours,
    imageUrl: row.imageUrl,
    lat: toNum(row.lat),
    long: toNum(row.long),
    suggestedFor: row.suggestedFor,
    notSuggestedFor: row.notSuggestedFor,
  };
}

function buildConditions({ search, priceTier }) {
  const conditions = [];
  if (search) conditions.push(ilike(restaurants.name, `%${search}%`));
  if (priceTier) conditions.push(eq(restaurants.priceTier, priceTier));
  return conditions.length > 0 ? and(...conditions) : undefined;
}

const selectCols = {
  id: restaurants.id,
  cityId: restaurants.cityId,
  city: cities.name,
  name: restaurants.name,
  description: restaurants.description,
  priceTier: restaurants.priceTier,
  rating: restaurants.rating,
  openingHours: restaurants.openingHours,
  imageUrl: restaurants.imageUrl,
  lat: restaurants.lat,
  long: restaurants.long,
  suggestedFor: restaurants.suggestedFor,
  notSuggestedFor: restaurants.notSuggestedFor,
  createdAt: restaurants.createdAt,
  updatedAt: restaurants.updatedAt,
};

export const restaurantService = {
  async getAll({ page = 1, limit = 20, search, priceTier } = {}) {
    const whereClause = buildConditions({ search, priceTier });

    const rows = await db
      .select(selectCols)
      .from(restaurants)
      .leftJoin(cities, eq(restaurants.cityId, cities.id))
      .where(whereClause)
      .orderBy(asc(restaurants.createdAt))
      .limit(limit)
      .offset((page - 1) * limit);
    return rows;
  },

  async getAllCount({ search, priceTier } = {}) {
    const whereClause = buildConditions({ search, priceTier });

    const [{ value }] = await db
      .select({ value: count() })
      .from(restaurants)
      .leftJoin(cities, eq(restaurants.cityId, cities.id))
      .where(whereClause);
    return Number(value);
  },

  async getById(id) {
    const rows = await db
      .select(selectCols)
      .from(restaurants)
      .leftJoin(cities, eq(restaurants.cityId, cities.id))
      .where(eq(restaurants.id, id))
      .limit(1);
    return rows[0] || null;
  },

  async create(data) {
    const rows = await db
      .insert(restaurants)
      .values({
        cityId: data.cityId,
        name: data.name,
        description: data.description,
        priceTier: data.priceTier,
        rating: data.rating,
        openingHours: data.openingHours,
        imageUrl: data.imageUrl,
        lat: orNull(data.lat),
        long: orNull(data.long),
        suggestedFor: data.suggestedFor ?? [],
        notSuggestedFor: data.notSuggestedFor ?? [],
      })
      .returning();
    return await this.getById(rows[0].id);
  },

  async update(id, data) {
    const updateData = {};
    if (data.cityId !== undefined) updateData.cityId = data.cityId;
    if (data.name !== undefined) updateData.name = data.name;
    if (data.description !== undefined) updateData.description = data.description;
    if (data.priceTier !== undefined) updateData.priceTier = data.priceTier;
    if (data.rating !== undefined) updateData.rating = data.rating;
    if (data.openingHours !== undefined) updateData.openingHours = data.openingHours;
    if (data.imageUrl !== undefined) updateData.imageUrl = data.imageUrl;
    if (data.lat !== undefined) updateData.lat = orNull(data.lat);
    if (data.long !== undefined) updateData.long = orNull(data.long);
    if (data.suggestedFor !== undefined) updateData.suggestedFor = data.suggestedFor;
    if (data.notSuggestedFor !== undefined) updateData.notSuggestedFor = data.notSuggestedFor;
    updateData.updatedAt = new Date();

    const rows = await db
      .update(restaurants)
      .set(updateData)
      .where(eq(restaurants.id, id))
      .returning();
    if (!rows[0]) return null;
    return await this.getById(rows[0].id);
  },

  async delete(id) {
    const rows = await db
      .delete(restaurants)
      .where(eq(restaurants.id, id))
      .returning();
    return rows[0] || null;
  },

  formatResponse(row) {
    return mapRestaurant(row);
  },
};
