import { authService } from '../modules/auth/auth.service.js';

/**
 * Gates write routes (POST/PUT/DELETE) across all CRUD modules. Expects a
 * `Bearer <token>` Authorization header; on success sets `req.user` to the
 * decoded JWT payload ({ sub, email }). Missing/invalid tokens are a 401
 * response, not a thrown error, since there's nothing for the client to
 * retry other than re-authenticating.
 */
export function requireAuth(req, res, next) {
  const header = req.headers.authorization || '';
  const [scheme, token] = header.split(' ');

  if (scheme !== 'Bearer' || !token) {
    return res.status(401).json({ error: 'Missing or invalid Authorization header' });
  }

  try {
    req.user = authService.verifyToken(token);
    next();
  } catch {
    return res.status(401).json({ error: 'Invalid or expired token' });
  }
}
