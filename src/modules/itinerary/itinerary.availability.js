/** Bounded-retry ceiling: at most 3 attempts to fill any one slot. */
export const RETRY_BOUND = 3;

const SUCCESS_CHANCE = 0.65;

const DENIAL_REASONS = {
  hotel: [
    'Fully booked for these dates',
    'No rooms left in the requested tier',
    'Reservation system temporarily unavailable',
  ],
  activity: [
    'Ticket allocation full for this slot',
    'Closed for unscheduled maintenance today',
    'Weather advisory in effect for this activity',
  ],
  restaurant: [
    'No tables available for this seating',
    'Kitchen fully booked for this time',
    'Private event, not accepting walk-ins',
  ],
};

function randomDenialReason(category) {
  const pool = DENIAL_REASONS[category] || DENIAL_REASONS.activity;
  return pool[Math.floor(Math.random() * pool.length)];
}

/**
 * Rolls simulated availability for one candidate attempt on one slot.
 *
 * Attempts 1-2 succeed at a flat 65% chance. Attempt 3 (the RETRY_BOUND-th
 * attempt) is FORCE-SUCCEEDED here unconditionally -- this is a deliberate
 * server-side safety net, not an oversight: a demo run must always
 * terminate, so the backend never trusts the model's `killswitch` argument
 * alone to guarantee that. `killswitch` is still accepted on the call
 * signature (the LLM is told to set it true on attempt 3 for its own
 * bookkeeping/instruction-following) but the roll itself ignores its value
 * once `attempt >= RETRY_BOUND`.
 * @param {{category: 'hotel'|'activity'|'restaurant', attempt: number, killswitch?: boolean}} params
 * @returns {{success: true} | {success: false, reason: string}}
 */
export function rollAvailability({ category, attempt }) {
  if (attempt >= RETRY_BOUND) {
    return { success: true };
  }
  if (Math.random() < SUCCESS_CHANCE) {
    return { success: true };
  }
  return { success: false, reason: randomDenialReason(category) };
}
