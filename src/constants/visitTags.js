import { ApiError } from '../utils/ApiError.js';

/**
 * The sealed visit-tag vocabulary (CONTEXT.md). Every `suggestedFor` /
 * `notSuggestedFor` array on hotels, attractions, and restaurants must draw
 * only from this list — kept as plain `text[]` columns (not a pgEnum array,
 * a known `drizzle-kit db:push` trouble spot) with validation living here
 * instead, so both CRUD validation and the itinerary matcher share one
 * source of truth.
 */
export const VISIT_TAGS = [
  'romantic',
  'family',
  'adventure',
  'nature',
  'beach',
  'urban',
  'view',
  'historic',
  'culture',
  'luxury',
  'rooftop',
];

const VISIT_TAG_SET = new Set(VISIT_TAGS);

/**
 * Throws a 400 ApiError if `arr` contains anything outside VISIT_TAGS.
 * `field` names the offending field in the error message (e.g.
 * `suggestedFor`) so validation errors are actionable for API consumers.
 * @param {unknown} arr
 * @param {string} field
 * @returns {void}
 */
export function assertValidTags(arr, field) {
  if (arr === undefined || arr === null) return;
  if (!Array.isArray(arr)) {
    throw new ApiError(400, `${field} must be an array of tags`);
  }
  for (const tag of arr) {
    if (!VISIT_TAG_SET.has(tag)) {
      throw new ApiError(400, `${field} contains an invalid tag: ${tag}`);
    }
  }
}
