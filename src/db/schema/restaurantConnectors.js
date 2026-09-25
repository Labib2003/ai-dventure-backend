import { pgTable, uuid, integer, timestamp } from 'drizzle-orm/pg-core';
import { travelModeEnum } from './travelConnectors.js';
import { hotels } from './hotels.js';
import { restaurants } from './restaurants.js';

// Structural mirror of attractionConnectors.js: how far a restaurant is
// from a given hotel, and by what mode.
export const restaurantConnectors = pgTable('restaurant_connectors', {
  id: uuid('id').defaultRandom().primaryKey(),
  hotelId: uuid('hotel_id')
    .notNull()
    .references(() => hotels.id, { onDelete: 'cascade' }),
  restaurantId: uuid('restaurant_id')
    .notNull()
    .references(() => restaurants.id, { onDelete: 'cascade' }),
  mode: travelModeEnum('mode').notNull(),
  time: integer('time').notNull(),
  createdAt: timestamp('created_at').defaultNow().notNull(),
  updatedAt: timestamp('updated_at').defaultNow().notNull(),
});
