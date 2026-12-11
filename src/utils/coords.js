import { ApiError } from './ApiError.js';

/** decimal columns come back from postgres-js as strings; null stays null. */
export function toNum(v) {
  return v === null || v === undefined ? null : Number(v);
}

/** Empty form values mean "not set". */
export function orNull(v) {
  return v === undefined || v === null || v === '' ? null : v;
}

/**
 * Validates optional lat/long (hotels, restaurants, cities may omit them).
 * Throws a 400 ApiError when a provided value is out of range.
 */
export function assertOptionalCoords({ lat, long }) {
  for (const [value, max, name] of [[lat, 90, 'lat'], [long, 180, 'long']]) {
    if (orNull(value) === null) continue;
    const n = Number(value);
    if (!Number.isFinite(n) || n < -max || n > max) {
      throw new ApiError(400, `${name} must be between -${max} and ${max}`);
    }
  }
}
