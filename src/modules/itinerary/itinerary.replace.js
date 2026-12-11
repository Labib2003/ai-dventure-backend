import db from '../../config/database.js';
import { hotels, attractions, restaurants } from '../../db/schema/index.js';
import { eq } from 'drizzle-orm';
import { chatJson } from '../../config/llm.js';
import { ApiError } from '../../utils/ApiError.js';
import { rankHotels, rankAttractions, rankRestaurants } from './itinerary.matcher.js';
import { toPayload } from './itinerary.tools.js';

export const REPLACEABLE = ['hotel', 'activity', 'restaurant'];

const SOURCES = {
  hotel: { table: hotels, rank: rankHotels },
  activity: { table: attractions, rank: rankAttractions },
  restaurant: { table: restaurants, rank: rankRestaurants },
};

/** What the LLM sees per option: enough to judge fit, nothing more. */
function summarize(category, row) {
  const common = { id: row.id, name: row.name, description: row.description ?? '', suggestedFor: row.suggestedFor };
  if (category === 'hotel') return { ...common, tier: row.category, pricePerNight: Number(row.price) };
  if (category === 'activity') {
    return { ...common, category: row.category, rating: Number(row.rating), entryFee: Number(row.entryFee), duration: row.duration, openingHours: row.openingHours };
  }
  return { ...common, tier: row.priceTier, rating: Number(row.rating), openingHours: row.openingHours };
}

/**
 * Picks an alternative for one booked slot. Candidates are the destination's
 * inventory minus the current pick and `excludeIds`, pre-ranked by the trip's
 * tag filter; the LLM chooses the one matching the user's request. If the
 * LLM is unavailable or answers with an unknown id, the top-ranked candidate
 * is used, so a change request always produces a result.
 * @returns {Promise<{payload: object, why: string|null}>}
 */
export async function findReplacement({ destinationCityId, category, currentId, excludeIds, request, tagFilter }) {
  const { table, rank } = SOURCES[category];
  const rows = await db.select().from(table).where(eq(table.cityId, destinationCityId));
  const exclude = new Set([currentId, ...excludeIds]);
  const ranked = rank(rows.filter((r) => !exclude.has(r.id)), tagFilter);
  if (ranked.length === 0) {
    throw new ApiError(404, 'No other options are available for this slot in this city');
  }

  let pick = ranked[0];
  let why = null;
  try {
    const out = await chatJson(
      'You help a traveller swap one item in their itinerary. Choose the single option that best matches their request. ' +
        `Their budget tiers are [${tagFilter.allowedTiers.join(', ')}]; only go outside them if the request asks for cheaper or more upscale. ` +
        'Reply as JSON: {"id":"<option id>","why":"<one friendly sentence, max 20 words, on why it fits>"}',
      JSON.stringify({ request, options: ranked.map((r) => summarize(category, r)) }),
    );
    const chosen = ranked.find((r) => r.id === out.id);
    if (chosen) {
      pick = chosen;
      why = typeof out.why === 'string' ? out.why : null;
    }
  } catch (err) {
    console.error('Replace LLM failed, using top-ranked option:', err.message);
  }

  return { payload: toPayload(category, pick), why };
}
