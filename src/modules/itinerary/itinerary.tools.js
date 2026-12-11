import db from '../../config/database.js';
import { hotels, attractions, restaurants } from '../../db/schema/index.js';
import { eq } from 'drizzle-orm';
import { rankHotels, rankAttractions, rankRestaurants } from './itinerary.matcher.js';
import { rollAvailability, RETRY_BOUND } from './itinerary.availability.js';
import { VISIT_TAGS } from '../../constants/visitTags.js';
import { HOTEL_TIERS } from './itinerary.constants.js';

const MAX_CANDIDATES = 5;

const num = (v) => (v === null || v === undefined ? null : Number(v));

/**
 * The display payload streamed to the UI for a booked slot (SSE `state`
 * events and the /replace endpoint share it). Carries everything a result
 * card, its map preview and the PDF need, so the frontend never refetches.
 * @param {'hotel'|'activity'|'restaurant'} category
 * @param {object} row - the raw DB row
 */
export function toPayload(category, row) {
  const base = {
    id: row.id,
    name: row.name,
    description: row.description ?? null,
    imageUrl: row.imageUrl ?? null,
    lat: num(row.lat),
    long: num(row.long),
  };
  if (category === 'hotel') return { ...base, price: Number(row.price), tier: row.category };
  if (category === 'activity') {
    return {
      ...base,
      rating: Number(row.rating),
      attractionCategory: row.category,
      openingHours: row.openingHours,
      entryFee: Number(row.entryFee),
      duration: row.duration,
    };
  }
  return { ...base, rating: Number(row.rating), tier: row.priceTier, openingHours: row.openingHours };
}

function validTags(tags) {
  return Array.isArray(tags) && tags.length > 0 && tags.every((t) => VISIT_TAGS.includes(t));
}

function validTiers(tiers) {
  return Array.isArray(tiers) && tiers.length > 0 && tiers.every((t) => HOTEL_TIERS.includes(t));
}

/**
 * @typedef {object} ItineraryRunContext
 * @property {Array<{slotId: string, category: string}>} slots - the full ordered slot skeleton
 * @property {Map<string, {status: string, payload: object}>} slotResults - slotId -> recorded outcome
 * @property {number} cursor - index into `slots` of the slot currently being filled
 * @property {Set<string>} usedAttractionIds - server-authoritative record of attractions already booked
 * @property {Map<string, {category: string, payload: object, raw: object}>} candidateCache - candidateId -> display payload, for check_availability to reference without re-querying
 * @property {string} destinationCityId
 * @property {boolean} finalized
 * @property {(event: object) => void} emit
 */

/**
 * Builds the tool-call handler map for one itinerary-generation run, closed
 * over its `ctx`. Kept as a factory (rather than free functions taking ctx
 * as a parameter) so itinerary.agent.js can look handlers up by tool name
 * directly off the returned object.
 * @param {ItineraryRunContext} ctx
 */
export function makeToolHandlers(ctx) {
  return {
    async search_hotels(args) {
      const { tags, allowedTiers } = args || {};
      if (!validTags(tags)) {
        return { error: 'tags must be a non-empty array drawn from the sealed visit-tag vocabulary given in the system prompt' };
      }
      if (!validTiers(allowedTiers)) {
        return { error: 'allowedTiers must be a non-empty array of hotel tiers given in the system prompt' };
      }

      const rows = await db.select().from(hotels).where(eq(hotels.cityId, ctx.destinationCityId));
      const tierPool = rows.filter((h) => allowedTiers.includes(h.category));
      const ranked = rankHotels(tierPool, { primary: tags, secondary: [] }).slice(0, MAX_CANDIDATES);

      const candidates = ranked.map((h) => {
        ctx.candidateCache.set(h.id, { category: 'hotel', payload: toPayload('hotel', h), raw: h });
        return { id: h.id, name: h.name, category: h.category, price: Number(h.price), suggestedFor: h.suggestedFor };
      });
      return { candidates };
    },

    async search_attractions(args) {
      const { tags, excludeIds } = args || {};
      if (!validTags(tags)) {
        return { error: 'tags must be a non-empty array drawn from the sealed visit-tag vocabulary given in the system prompt' };
      }

      // Server-tracked usedAttractionIds is authoritative and always
      // applied, regardless of what excludeIds the LLM does or doesn't
      // pass -- never solely trusting the model to remember what's used.
      const excludeSet = new Set([
        ...(Array.isArray(excludeIds) ? excludeIds : []),
        ...ctx.usedAttractionIds,
      ]);

      const rows = await db.select().from(attractions).where(eq(attractions.cityId, ctx.destinationCityId));
      const pool = rows.filter((a) => !excludeSet.has(a.id));
      const ranked = rankAttractions(pool, { primary: tags, secondary: [] }).slice(0, MAX_CANDIDATES);

      const candidates = ranked.map((a) => {
        ctx.candidateCache.set(a.id, { category: 'activity', payload: toPayload('activity', a), raw: a });
        return { id: a.id, name: a.name, category: a.category, rating: Number(a.rating), suggestedFor: a.suggestedFor };
      });
      return { candidates };
    },

    async search_restaurants(args) {
      const { tags, allowedTiers } = args || {};
      if (!validTags(tags)) {
        return { error: 'tags must be a non-empty array drawn from the sealed visit-tag vocabulary given in the system prompt' };
      }
      if (!validTiers(allowedTiers)) {
        return { error: 'allowedTiers must be a non-empty array of price tiers given in the system prompt' };
      }

      const rows = await db.select().from(restaurants).where(eq(restaurants.cityId, ctx.destinationCityId));
      const tierPool = rows.filter((r) => allowedTiers.includes(r.priceTier));
      const ranked = rankRestaurants(tierPool, { primary: tags, secondary: [] }).slice(0, MAX_CANDIDATES);

      const candidates = ranked.map((r) => {
        ctx.candidateCache.set(r.id, { category: 'restaurant', payload: toPayload('restaurant', r), raw: r });
        return { id: r.id, name: r.name, priceTier: r.priceTier, rating: Number(r.rating), suggestedFor: r.suggestedFor };
      });
      return { candidates };
    },

    async check_availability(args) {
      const { candidateId, category, attempt, killswitch } = args || {};

      const expected = ctx.slots[ctx.cursor];
      if (!expected) {
        return { error: 'No slot is currently open; call finalize_itinerary.' };
      }
      // slotId is never an LLM argument -- the backend owns the cursor.
      // A category mismatch means the model has lost track of which slot
      // is current, so this is a tool ERROR forcing self-correction, not a
      // silent accept.
      if (category !== expected.category) {
        return {
          error: `Category mismatch: the current slot ("${expected.slotId}") expects category "${expected.category}", not "${category}". Do not guess a slotId -- the backend tracks it internally.`,
        };
      }
      if (!candidateId || typeof candidateId !== 'string') {
        return { error: 'candidateId is required' };
      }
      if (!Number.isInteger(attempt) || attempt < 1 || attempt > RETRY_BOUND) {
        return { error: `attempt must be an integer between 1 and ${RETRY_BOUND}` };
      }

      const cached = ctx.candidateCache.get(candidateId);
      if (!cached || cached.category !== category) {
        return { error: 'Unknown candidateId for this category -- call the matching search_* tool first.' };
      }

      const slotId = expected.slotId;
      ctx.emit({ type: 'state', slotId, category, status: 'pending', payload: cached.payload });

      const roll = rollAvailability({ category, attempt, killswitch });

      if (!roll.success) {
        ctx.emit({ type: 'state', slotId, category, status: 'failed', reason: roll.reason, payload: cached.payload });
        return { status: 'failed', reason: roll.reason, attempt, retriesLeft: Math.max(0, RETRY_BOUND - attempt) };
      }

      ctx.emit({ type: 'state', slotId, category, status: 'success', payload: cached.payload });
      ctx.slotResults.set(slotId, { status: 'success', payload: cached.payload });
      ctx.cursor += 1;
      if (category === 'activity') ctx.usedAttractionIds.add(candidateId);

      return { status: 'success', slotId };
    },

    async finalize_itinerary() {
      const stillPending = ctx.slots.filter((s) => {
        if (s.category !== 'hotel' && s.category !== 'activity' && s.category !== 'restaurant') return false;
        return ctx.slotResults.get(s.slotId)?.status !== 'success';
      });
      if (stillPending.length > 0) {
        return {
          error: `Cannot finalize -- these slots are still pending: ${stillPending.map((s) => s.slotId).join(', ')}`,
        };
      }
      ctx.finalized = true;
      return { status: 'ok' };
    },
  };
}

export const TOOL_DEFINITIONS = [
  {
    type: 'function',
    function: {
      name: 'search_hotels',
      description: 'Search hotels in the destination city, ranked by fit to the given visit tags and filtered to the given price tiers. Returns up to 5 candidates.',
      parameters: {
        type: 'object',
        properties: {
          tags: { type: 'array', items: { type: 'string', enum: VISIT_TAGS }, description: 'The visit tags from the system prompt to rank by.' },
          allowedTiers: { type: 'array', items: { type: 'string', enum: HOTEL_TIERS }, description: 'The allowed hotel tiers from the system prompt.' },
        },
        required: ['tags', 'allowedTiers'],
      },
    },
  },
  {
    type: 'function',
    function: {
      name: 'search_attractions',
      description: 'Search attractions in the destination city, ranked by fit to the given visit tags. Already-used attraction ids are always excluded server-side. Returns up to 5 candidates.',
      parameters: {
        type: 'object',
        properties: {
          tags: { type: 'array', items: { type: 'string', enum: VISIT_TAGS }, description: 'The visit tags from the system prompt to rank by.' },
          excludeIds: { type: 'array', items: { type: 'string' }, description: 'Attraction ids you want to avoid repeating (optional; already-used ids are excluded automatically).' },
        },
        required: ['tags'],
      },
    },
  },
  {
    type: 'function',
    function: {
      name: 'search_restaurants',
      description: 'Search restaurants in the destination city, ranked by fit to the given visit tags and filtered to the given price tiers. Returns up to 5 candidates.',
      parameters: {
        type: 'object',
        properties: {
          tags: { type: 'array', items: { type: 'string', enum: VISIT_TAGS }, description: 'The visit tags from the system prompt to rank by.' },
          allowedTiers: { type: 'array', items: { type: 'string', enum: HOTEL_TIERS }, description: 'The allowed price tiers from the system prompt.' },
        },
        required: ['tags', 'allowedTiers'],
      },
    },
  },
  {
    type: 'function',
    function: {
      name: 'check_availability',
      description: "Attempt to book the given candidate into the CURRENT slot (the backend tracks which slot is current -- never guess or pass a slotId). Emits pending/failed/success events live. On failure, retry with attempt+1 (up to 3), optionally with a different candidateId.",
      parameters: {
        type: 'object',
        properties: {
          candidateId: { type: 'string', description: 'The id of a candidate previously returned by a search_* tool.' },
          category: { type: 'string', enum: ['hotel', 'activity', 'restaurant'], description: 'Must match the category of the current slot.' },
          attempt: { type: 'integer', minimum: 1, maximum: RETRY_BOUND, description: 'This attempt number for the current slot, starting at 1.' },
          killswitch: { type: 'boolean', description: 'Set true on the final (3rd) attempt. The backend guarantees success once attempt reaches 3 regardless of this value.' },
        },
        required: ['candidateId', 'category', 'attempt'],
      },
    },
  },
  {
    type: 'function',
    function: {
      name: 'finalize_itinerary',
      description: 'Call once every slot has a recorded successful booking, to end the planning run. Returns an error listing any still-pending slots if called too early.',
      parameters: { type: 'object', properties: {} },
    },
  },
];
