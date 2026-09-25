import bcrypt from 'bcryptjs';
import jwt from 'jsonwebtoken';
import db from '../../config/database.js';
import { users } from '../../db/schema/index.js';
import { eq } from 'drizzle-orm';
import { ApiError } from '../../utils/ApiError.js';

const JWT_EXPIRES_IN = '1d';

/**
 * Reads JWT_SECRET lazily (at call time, not import time) so a missing
 * secret fails loudly on first use with a clear message rather than as a
 * confusing downstream jsonwebtoken error, while still letting the rest of
 * the app (routes that don't need auth) boot even if it's unset.
 * @returns {string}
 */
function getJwtSecret() {
  const secret = process.env.JWT_SECRET;
  if (!secret) {
    throw new Error('JWT_SECRET environment variable is not set');
  }
  return secret;
}

function signToken(user) {
  return jwt.sign({ sub: user.id, email: user.email }, getJwtSecret(), { expiresIn: JWT_EXPIRES_IN });
}

function formatUser(user) {
  return { id: user.id, email: user.email };
}

export const authService = {
  async register({ email, password }) {
    const passwordHash = await bcrypt.hash(password, 10);
    // A duplicate email throws a Postgres 23505 unique-violation, which
    // flows through the existing errorHandler.js -> 409, unchanged.
    const rows = await db
      .insert(users)
      .values({ email, passwordHash })
      .returning();
    const user = rows[0];
    return { token: signToken(user), user: formatUser(user) };
  },

  async login({ email, password }) {
    const rows = await db.select().from(users).where(eq(users.email, email)).limit(1);
    const user = rows[0];
    if (!user) {
      throw new ApiError(401, 'Invalid credentials');
    }
    const valid = await bcrypt.compare(password, user.passwordHash);
    if (!valid) {
      throw new ApiError(401, 'Invalid credentials');
    }
    return { token: signToken(user), user: formatUser(user) };
  },

  verifyToken(token) {
    return jwt.verify(token, getJwtSecret());
  },
};
