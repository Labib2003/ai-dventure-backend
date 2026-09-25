# CONTEXT.md

Travel itinerary planner backend (ai-dventure). The data layer (cities, hotels, attractions, connectors) is CRUD-only today; this context covers the agentic planning layer being designed.

## Glossary

- **Itinerary** — a complete trip plan: an ordered set of days, each with a hotel and a schedule of visited places, built from user inputs (start city, destination, duration, focus).
- **Trip specifics** — the user's raw inputs to a planning request: start city, destination city, number of days, and a focus (free-form, e.g. "romantic", "nature", "with infants"). The natural-language part of the request.
- **Focus** — the free-form natural-language description of the kind of trip the user wants (e.g. "romantic weekend", "family with a toddler"). Contrast with **Visit tags** below.
- **Visit tags** — a fixed, closed vocabulary of labels describing a place's suitability. Sealed for this effort: `romantic`, `family`, `adventure`, `nature`, `beach`, `urban`, `view`, `historic`, `culture`, `luxury`, `rooftop`. Realized per-entity as two arrays: **Suggested for** and **Not suggested for**.
- **Suggested for / Not suggested for** — the two tag arrays on each hotel, attraction, and restaurant. Suggested-for lists what the place fits; not-suggested-for lists what it conflicts with (e.g. a place not-suggested-for `children` should be avoided on a family trip). The engine's matching source of truth.
- **Intent mapping** — the LLM step that translates **Trip specifics** into a concrete **Visit tags** filter. One of the LLM's tasks; contributions are: intent mapping, candidate choice/narration, and recovery decisions.
- **Planning engine** — the build layer that assembles the itinerary. Constraint evaluation is deterministic: tag filtering, budget and distance bounds, connector times, opening hours, and the availability RNG roll are computed as facts handed to the LLM. The LLM chooses among candidates and decides recovery when a fact (e.g. a denial) blocks one. So: constraints are deterministic, decisions are the LLM's.
- **Availability** — simulated runtime availability of a hotel (room tier) or a place (open/overbooked) on a given day; the **Planning engine** may retry or reshuffle when availability is denied.
- **Bounded retry** — the agent may attempt a limited number of candidates before giving up the current slot and moving on; it does not loop forever.
- **Killswitch** — a flag the agent passes as true on the last-resort attempt to short-circuit the availability RNG, guaranteeing that attempt succeeds. Makes the bounded retry deterministic and demoable.
- **Amenity ranking** — how the agent orders tag-matching candidates when choosing: by hotel `category` tier and `price` (budget fit), and by attraction `rating`; no synthetic ranking field.
- **State event** — the backend's streaming unit: a JSON object written to the SSE channel describing one transition. Carries a `category` (which kind of thing — travel mode, hotel, activity, restaurant, meal), a `status` atom (`pending`/`failed`/`success`, and failures carry a `reason`), plus any payload (candidate id/name, mode, travel time). The frontend owns all rendering — which cards to show, dim, replace, solidify, or delete — driven by these events. The backend does not model cards.
- **Stop slot** — a fixed position in the itinerary (day + role) that accepts candidate attempts until finalized. Identified by a stable `slotId` (e.g. `leg` for the travel leg, `d1-hotel` for a day's hotel), carried on every state event so the frontend keeps one card per slot and knows a success replaces the failed candidate in the same slot rather than appending a new card.
- **Travel leg** — a plan element for moving between the start city and the destination (e.g. bus/train/plane), chosen and streamed as one category of stop.
