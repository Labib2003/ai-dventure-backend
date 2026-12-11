import { pgTable, uuid, varchar, text, decimal, timestamp } from 'drizzle-orm/pg-core';
import { sql } from 'drizzle-orm';
import { cities } from './cities.js';
import { hotelCategoryEnum } from './hotels.js';

// Reuses hotelCategoryEnum (Budget/Standard/Premium/Luxury) for priceTier —
// one budget-tier enum serves both hotels and restaurants, avoiding a
// duplicate Postgres enum type for what is conceptually the same concept.
export const restaurants = pgTable('restaurants', {
  id: uuid('id').defaultRandom().primaryKey(),
  cityId: uuid('city_id')
    .notNull()
    .references(() => cities.id, { onDelete: 'cascade' }),
  name: varchar('name', { length: 255 }).notNull(),
  description: text('description').notNull(),
  priceTier: hotelCategoryEnum('price_tier').notNull(),
  rating: decimal('rating', { precision: 3, scale: 2 }).notNull(),
  openingHours: varchar('opening_hours', { length: 100 }).notNull(),
  imageUrl: text('image_url').notNull(),
  lat: decimal('lat', { precision: 10, scale: 7 }),
  long: decimal('long', { precision: 10, scale: 7 }),
  suggestedFor: text('suggested_for').array().notNull().default(sql`'{}'::text[]`),
  notSuggestedFor: text('not_suggested_for').array().notNull().default(sql`'{}'::text[]`),
  createdAt: timestamp('created_at').defaultNow().notNull(),
  updatedAt: timestamp('updated_at').defaultNow().notNull(),
});
