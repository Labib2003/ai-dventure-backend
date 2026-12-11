import { pgTable, uuid, varchar, text, decimal, timestamp } from 'drizzle-orm/pg-core';

export const cities = pgTable('cities', {
  id: uuid('id').defaultRandom().primaryKey(),
  name: varchar('name', { length: 255 }).notNull().unique(),
  description: text('description').notNull(),
  // Drive the live weather lookup and map centering. Nullable so existing
  // rows survive `db:push`; weather is unavailable until they're filled.
  lat: decimal('lat', { precision: 10, scale: 7 }),
  long: decimal('long', { precision: 10, scale: 7 }),
  imageUrl: text('image_url'),
  createdAt: timestamp('created_at').defaultNow().notNull(),
  updatedAt: timestamp('updated_at').defaultNow().notNull(),
});
