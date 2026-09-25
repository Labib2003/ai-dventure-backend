import { HOTEL_TIERS } from './itinerary.constants.js';

const TIER_RANK = Object.fromEntries(HOTEL_TIERS.map((tier, i) => [tier, i]));

/**
 * Weighted tag-overlap score: 2 points per primary tag the entity's
 * `suggestedFor` shares with the filter, 1 point per secondary tag. Pure
 * and side-effect free by design -- this is the ranking core the itinerary
 * tools call per search, so it's cheap to unit-test in isolation from the
 * DB/LLM plumbing around it.
 * @param {{suggestedFor?: string[]}} entity
 * @param {{primary: string[], secondary: string[]}} tagFilter
 * @returns {number}
 */
export function scoreTags(entity, { primary, secondary }) {
  const suggested = entity.suggestedFor || [];
  const primaryHits = primary.filter((t) => suggested.includes(t)).length;
  const secondaryHits = secondary.filter((t) => suggested.includes(t)).length;
  return 2 * primaryHits + 1 * secondaryHits;
}

/**
 * Drops any candidate whose `notSuggestedFor` overlaps the full target-tag
 * set (primary + secondary). Falls back to the unfiltered list if
 * exclusion would empty the pool -- a demo must always have *something* to
 * offer, so a too-aggressive exclusion is relaxed rather than left to
 * starve a search_* tool call. This fallback is deliberate, not a bug: it
 * keeps `search_*` from ever returning zero candidates for a city with any
 * inventory at all.
 * @param {Array<{notSuggestedFor?: string[]}>} entities
 * @param {{primary: string[], secondary: string[]}} tagFilter
 * @returns {Array<object>}
 */
export function excludeConflicts(entities, { primary, secondary }) {
  const targetTags = new Set([...primary, ...secondary]);
  const filtered = entities.filter((e) => {
    const notSuggested = e.notSuggestedFor || [];
    return !notSuggested.some((t) => targetTags.has(t));
  });
  return filtered.length > 0 ? filtered : entities;
}

function byScoreDesc(tagFilter) {
  return (a, b) => scoreTags(b, tagFilter) - scoreTags(a, tagFilter);
}

/**
 * Ranks hotel candidates: score desc, then cheaper tier first, then price
 * asc. Applies excludeConflicts first.
 */
export function rankHotels(hotels, tagFilter) {
  const pool = excludeConflicts(hotels, tagFilter);
  const scored = byScoreDesc(tagFilter);
  return [...pool].sort((a, b) => {
    const scoreDiff = scored(a, b);
    if (scoreDiff !== 0) return scoreDiff;
    const tierDiff = TIER_RANK[a.category] - TIER_RANK[b.category];
    if (tierDiff !== 0) return tierDiff;
    return Number(a.price) - Number(b.price);
  });
}

/**
 * Ranks restaurant candidates: score desc, then cheaper tier first, then
 * rating desc. Applies excludeConflicts first.
 */
export function rankRestaurants(restaurants, tagFilter) {
  const pool = excludeConflicts(restaurants, tagFilter);
  const scored = byScoreDesc(tagFilter);
  return [...pool].sort((a, b) => {
    const scoreDiff = scored(a, b);
    if (scoreDiff !== 0) return scoreDiff;
    const tierDiff = TIER_RANK[a.priceTier] - TIER_RANK[b.priceTier];
    if (tierDiff !== 0) return tierDiff;
    return Number(b.rating) - Number(a.rating);
  });
}

/**
 * Ranks attraction candidates: score desc, then rating desc. Applies
 * excludeConflicts first.
 */
export function rankAttractions(attractions, tagFilter) {
  const pool = excludeConflicts(attractions, tagFilter);
  const scored = byScoreDesc(tagFilter);
  return [...pool].sort((a, b) => {
    const scoreDiff = scored(a, b);
    if (scoreDiff !== 0) return scoreDiff;
    return Number(b.rating) - Number(a.rating);
  });
}
