// The 4 fixed reason options and 3 fixed budget options the search form
// allows (literal strings, cross-repo contract -- note "city life" has a
// space, matched verbatim against the request body).
export const REASONS = ['nature', 'history', 'city life', 'romantic'];
export const BUDGETS = ['budget', 'premium', 'luxury'];

export const HOTEL_TIERS = ['Budget', 'Standard', 'Premium', 'Luxury'];

// Deterministic intent-mapping table (scope decision: intent mapping is
// deterministic, not LLM-driven -- the LLM only sees the resolved tag
// filter, never the raw `reason` string).
const REASON_TAGS = {
  nature: { primary: ['nature', 'adventure', 'beach'], secondary: ['view'] },
  history: { primary: ['historic', 'culture'], secondary: ['urban'] },
  'city life': { primary: ['urban', 'rooftop'], secondary: ['culture', 'view'] },
  romantic: { primary: ['romantic', 'luxury'], secondary: ['view', 'rooftop'] },
};

const BUDGET_TIERS = {
  budget: ['Budget', 'Standard'],
  premium: ['Standard', 'Premium'],
  luxury: ['Premium', 'Luxury'],
};

/**
 * Builds the deterministic tag filter for a request: weighted primary/
 * secondary visit-tag sets (for itinerary.matcher's scoreTags) plus the
 * allowed hotel/restaurant tiers. `infants > 0` unconditionally unions
 * `family` into the primary set regardless of `reason` -- the one
 * cross-cutting rule in an otherwise table-driven mapping.
 * @param {{reason: string, budget: string, infants: number}} params
 * @returns {{primary: string[], secondary: string[], allowedTiers: string[]}}
 */
export function buildTagFilter({ reason, budget, infants }) {
  const base = REASON_TAGS[reason];
  const primary = infants > 0 ? [...new Set([...base.primary, 'family'])] : [...base.primary];
  return {
    primary,
    secondary: [...base.secondary],
    allowedTiers: BUDGET_TIERS[budget],
  };
}
