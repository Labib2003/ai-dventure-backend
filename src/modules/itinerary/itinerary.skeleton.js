// Fixed clock-time role template for a full (non-arrival) day.
const FULL_DAY_TEMPLATE = [
  { role: 'breakfast', category: 'restaurant' },
  { role: 'morning', category: 'activity' },
  { role: 'lunch', category: 'restaurant' },
  { role: 'afternoon', category: 'activity' },
  { role: 'evening', category: 'activity' },
  { role: 'dinner', category: 'restaurant' },
  { role: 'rest', category: 'rest' },
];

const ROLE_CATEGORY = Object.fromEntries(FULL_DAY_TEMPLATE.map((t) => [t.role, t.category]));

/**
 * How many of day 1's activity slots survive a long travel leg. A longer
 * leg eats further into the day, so day 1 keeps only the roles closest to
 * evening (morning is the first casualty, then afternoon).
 * @param {number} travelMinutes
 * @returns {1 | 2 | 3}
 */
function day1ActivityCount(travelMinutes) {
  if (travelMinutes >= 300) return 1;
  if (travelMinutes >= 120) return 2;
  return 3;
}

/**
 * Day 1's role list, trimmed by travel-time capacity: meals only appear
 * around the activity slots that survive (no breakfast if morning is cut,
 * lunch always present once afternoon/morning exist), then rest.
 * @param {number} travelMinutes
 * @returns {string[]}
 */
function buildDay1Roles(travelMinutes) {
  const count = day1ActivityCount(travelMinutes);
  if (count >= 3) return ['breakfast', 'morning', 'lunch', 'afternoon', 'evening', 'dinner', 'rest'];
  if (count === 2) return ['lunch', 'afternoon', 'evening', 'dinner', 'rest'];
  return ['evening', 'dinner', 'rest'];
}

/**
 * Pure, deterministic slot-skeleton builder -- computed once, before any
 * LLM call, and shared verbatim between the first `plan` SSE event and the
 * agent's internal slot cursor. Given the same `days`/`travelMinutes`, the
 * frontend (which also builds its card list from the `plan` event) and the
 * backend agent loop are guaranteed to agree on the full ordered slot list.
 * @param {number} days
 * @param {number} travelMinutes
 * @returns {Array<{slotId: string, category: 'travel'|'hotel'|'activity'|'restaurant'|'rest'}>}
 */
export function buildSlotSkeleton(days, travelMinutes) {
  const slots = [
    { slotId: 'leg', category: 'travel' },
    { slotId: 'hotel', category: 'hotel' },
  ];

  for (const role of buildDay1Roles(travelMinutes)) {
    slots.push({ slotId: `d1-${role}`, category: ROLE_CATEGORY[role] });
  }

  for (let day = 2; day <= days; day++) {
    for (const { role, category } of FULL_DAY_TEMPLATE) {
      slots.push({ slotId: `d${day}-${role}`, category });
    }
  }

  return slots;
}

/** travel/rest slots are auto-resolved by the backend driver, never routed through the LLM/tools. */
export function isAutoResolved(category) {
  return category === 'travel' || category === 'rest';
}
