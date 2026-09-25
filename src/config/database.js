import postgres from 'postgres';
import { drizzle } from 'drizzle-orm/postgres-js';
import { config } from 'dotenv';

config();

const connectionString = process.env.DATABASE_URL;

// Local/docker-compose Postgres has no SSL listener; only Supabase's hosted
// pooler (and similar remote hosts) requires it.
const isLocalDb = /^(localhost|127\.0\.0\.1)/.test(new URL(connectionString).hostname);

const client = postgres(connectionString, {
  prepare: false,
  ssl: isLocalDb ? false : 'require',
});
const db = drizzle(client);

export default db;
