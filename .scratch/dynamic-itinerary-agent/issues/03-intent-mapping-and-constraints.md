# 03 - Design intent-to-tags mapping and deterministic constraints

Type: grilling

## Question

How does the LLM translate trip specifics (focus + constraints like "with infants") into a visit-tag filter, and how are the deterministic constraints (budget, distance, connector time, opening hours) computed and handed to the LLM for candidate choice?

Settled high level: LLM maps intent→tags; constraints are deterministic facts the LLM reasons over (not pre-scripted loops). Open: the prompt/structured-output shape for the mapping step, the constraint signatures the agent can query, and how candidate ordering (amenity ranking: hotel category/price, attraction rating) is surfaced.

Blocked by: 02 (needs the settled tag vocabulary)
