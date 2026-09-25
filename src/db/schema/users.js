import { pgTable, uuid, varchar, timestamp } from 'drizzle-orm/pg-core';

// Deliberately minimal — no name/role field. Every registered user has the
// same admin-level access in this demo, so there's nothing to differentiate.
export const users = pgTable('users', {
  id: uuid('id').defaultRandom().primaryKey(),
  email: varchar('email', { length: 255 }).notNull().unique(),
  passwordHash: varchar('password_hash', { length: 255 }).notNull(),
  createdAt: timestamp('created_at').defaultNow().notNull(),
  updatedAt: timestamp('updated_at').defaultNow().notNull(),
});
