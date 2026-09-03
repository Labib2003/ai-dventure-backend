# 05 - Schema changes: suggestion tags, restaurant category, migration

Type: task

## Question

What schema and seed changes are required to support the tag system and restaurants, and are they applied?

Settled: hotels/attractions get `suggestedFor`/`notSuggestedFor` tag arrays; restaurants become an attraction category (or a flag) with their own tags, reusing the attraction table and connector graph; budget/distance/time fields already exist for gating. This ticket does the work: add the columns/enums to `src/db/schema/`, generate+run a migration, and extend `src/db/seed.js` so the demo cities are tagged and have restaurants.

Blocks nothing downstream; must be done before the agent/demo can be built against real data.

Blocked by: 02 (needs the settled tag vocabulary)
