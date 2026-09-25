# Map: Dynamic Itinerary Agent

## Destination

A working, demoable **agentic single-destination itinerary generator** (backend only) that takes trip specifics (start, destination, duration, focus), maps intent to visit-tags via an LLM step, builds a realistic multi-day plan (travel leg, hotel, 2–3 visits/day with meal-gapped restaurants, all within budget/distance/time), subject to simulated RNG availability with bounded retry + killswitch — streaming **state events over SSE** so the frontend can render cards that appear, dim, fail with a reason, and solidify one by one. Same inputs, different outputs by RNG.

## Notes

- **Domain**: single-context. Consult `CONTEXT.md` at repo root for vocabulary (Itinerary, Trip specifics, Focus, Visit tags, Suggested-for/Not-suggested-for, Intent mapping, Planning engine, Availability, Bounded retry, Killswitch, Amenity ranking, State event, Travel leg).
- **Stack**: Express + Drizzle + Postgres (CRUD already built); OpenAI SDK via OpenRouter free models; no LangChain. This map carries **execution** — the destination is a running demo, so tickets may resolve by producing working pieces, not just decisions.
- **Division of labor (settled)**: constraints are deterministic facts (tag filter, budget/distance, connector times, opening hours, RNG roll); candidate choice, narration, and recovery decisions are the LLM's, streamed as state events.
- **Key settled facts**: backend-only, SSE (not WebSocket), single-destination, stateless (no persistence of generated itineraries), frontend owns all card rendering (backend emits category+status+reason+payload only).
- **Skills**: use `/grilling`, `/domain-modeling`, `/tdd`, `/implement` when resolving. Research tickets resolve via `/research` subagents on a throwaway `research/<name>` branch.

## Decisions so far

<!-- the index — one line per closed ticket: enough to judge relevance, then zoom the link for the detail the ticket holds -->

- [07 - Provider wiring](issues/07-provider-wiring.md) — Primary model `z-ai/glm-5.2:free` (tools+structured outputs+streaming), fallback `openrouter/free`; OpenAI SDK @ `/api/v1`, `json_schema` response_format (validate in code), accumulate tool_call deltas by index for SSE.
- [01 - Tile the SSE state-event schema](issues/01-sse-state-event-schema.md) — Per-attempt events, stable `slotId` (one card per slot, swap on success), explicit terminal `complete`/`aborted` event, fixed envelope + typed payload, SSE arrival order is the ordering (no seq), human-readable `reason` for display. Stop slot added to the glossary.

## Not yet specified

- **SSE transport bridging** — now 09.
- **Tag vocabulary evolution** — the exact fixed enum of visit tags grows as the seed data is extended; keep in sync with the suggestion tags ticket.
- **Budget model** — how "within budget" is computed from hotel price + attraction entry fees + restaurant spend per day; currently hand-waved.
- **Day-template granularity** — exact slot boundaries (meal windows vs. open morning/afternoon/evening) that the itinerary streamer follows.
- **Error/edge states** — zero-candidate results, exhausted retries, no tags mapped; *when* the stream aborts (the `aborted` event shape is settled in 01). Conditions resolve with 03/04.

## Out of scope

- Multi-city itineraries using the travelConnector graph (single-destination only for the demo).
- Persisting generated itineraries, auth, and history (stateless; the frontend holds the result).
- The frontend itself, and the exact card rendering/lifecycle (frontend owns that; backend only streams state events).
