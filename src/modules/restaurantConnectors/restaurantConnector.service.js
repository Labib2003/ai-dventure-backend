import db from '../../config/database.js';
import { restaurantConnectors, hotels, restaurants } from '../../db/schema/index.js';
import { eq, ilike, asc, and, or, count } from 'drizzle-orm';
import { alias } from 'drizzle-orm/pg-core';

const hotelAlias = alias(hotels, 'hotel');
const restaurantAlias = alias(restaurants, 'restaurant');

function mapConnector(row) {
  return {
    id: row.id,
    hotelId: row.hotelId,
    hotel: row.hotel,
    restaurantId: row.restaurantId,
    restaurant: row.restaurant,
    mode: row.mode,
    time: row.time,
  };
}

function buildConditions({ search, mode }) {
  const conditions = [];
  if (search) {
    conditions.push(
      or(ilike(hotelAlias.name, `%${search}%`), ilike(restaurantAlias.name, `%${search}%`)),
    );
  }
  if (mode) conditions.push(eq(restaurantConnectors.mode, mode));
  return conditions.length > 0 ? and(...conditions) : undefined;
}

const selectCols = {
  id: restaurantConnectors.id,
  hotelId: restaurantConnectors.hotelId,
  hotel: hotelAlias.name,
  restaurantId: restaurantConnectors.restaurantId,
  restaurant: restaurantAlias.name,
  mode: restaurantConnectors.mode,
  time: restaurantConnectors.time,
  createdAt: restaurantConnectors.createdAt,
  updatedAt: restaurantConnectors.updatedAt,
};

export const restaurantConnectorService = {
  async getAll({ page = 1, limit = 20, search, mode } = {}) {
    const whereClause = buildConditions({ search, mode });

    const rows = await db
      .select(selectCols)
      .from(restaurantConnectors)
      .leftJoin(hotelAlias, eq(restaurantConnectors.hotelId, hotelAlias.id))
      .leftJoin(restaurantAlias, eq(restaurantConnectors.restaurantId, restaurantAlias.id))
      .where(whereClause)
      .orderBy(asc(restaurantConnectors.createdAt))
      .limit(limit)
      .offset((page - 1) * limit);
    return rows;
  },

  async getAllCount({ search, mode } = {}) {
    const whereClause = buildConditions({ search, mode });

    const [{ value }] = await db
      .select({ value: count() })
      .from(restaurantConnectors)
      .leftJoin(hotelAlias, eq(restaurantConnectors.hotelId, hotelAlias.id))
      .leftJoin(restaurantAlias, eq(restaurantConnectors.restaurantId, restaurantAlias.id))
      .where(whereClause);
    return Number(value);
  },

  async getById(id) {
    const rows = await db
      .select(selectCols)
      .from(restaurantConnectors)
      .leftJoin(hotelAlias, eq(restaurantConnectors.hotelId, hotelAlias.id))
      .leftJoin(restaurantAlias, eq(restaurantConnectors.restaurantId, restaurantAlias.id))
      .where(eq(restaurantConnectors.id, id))
      .limit(1);
    return rows[0] || null;
  },

  async create(data) {
    const rows = await db
      .insert(restaurantConnectors)
      .values({
        hotelId: data.hotelId,
        restaurantId: data.restaurantId,
        mode: data.mode,
        time: data.time,
      })
      .returning();
    return await this.getById(rows[0].id);
  },

  async update(id, data) {
    const updateData = {};
    if (data.hotelId !== undefined) updateData.hotelId = data.hotelId;
    if (data.restaurantId !== undefined) updateData.restaurantId = data.restaurantId;
    if (data.mode !== undefined) updateData.mode = data.mode;
    if (data.time !== undefined) updateData.time = data.time;
    updateData.updatedAt = new Date();

    const rows = await db
      .update(restaurantConnectors)
      .set(updateData)
      .where(eq(restaurantConnectors.id, id))
      .returning();
    if (!rows[0]) return null;
    return await this.getById(rows[0].id);
  },

  async delete(id) {
    const rows = await db
      .delete(restaurantConnectors)
      .where(eq(restaurantConnectors.id, id))
      .returning();
    return rows[0] || null;
  },

  formatResponse(row) {
    return mapConnector(row);
  },
};
