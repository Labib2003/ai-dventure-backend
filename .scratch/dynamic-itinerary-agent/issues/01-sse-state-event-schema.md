# 01 - Tile the SSE state-event schema

Type: grilling

## Question

What is the exact backend streaming contract the frontend consumes — the set of state event shapes and their ordering?

The frontend owns all card rendering and decides what to show, dim, replace, or delete from these events. The backend must stream a sequence of JSON objects, each carrying at least a `category` (travel, hotel, activity, restaurant, meal), a `status` atom (`pending`/`failed`/`success`, failures carrying a `reason`), and payload (candidate id/name, mode, travel time, etc.).

Settle: the full field set per event, the closed list of categories and status atoms, whether events are per-candidate or per-stop, and how a stream signals completion/abandon.

Status: resolved

Blocked by: (none)

## Answer

**Per-attempt events, stable `slotId`, explicit terminal event, fixed envelope + typed payload, SSE arrival order is the ordering (no seq).**

Every event is one JSON object on the SSE channel, sent in arrival order. Two event families:

```jsonc
// State events — one per candidate attempt, identified by slotId
{ "type": "state", "slotId": "d1-hotel",  "category": "hotel",      "status": "pending", "payload": { "id": 5, "name": "Grand", "price": 180 } }
{ "type": "state", "slotId": "d1-hotel",  "category": "hotel",      "status": "failed",  "reason": "Overbooked for this date", "payload": { "id": 5, "name": "Grand", "price": 180 } }
{ "type": "state", "slotId": "d1-hotel",  "category": "hotel",      "status": "success", "payload": { "id": 9, "name": "Ritz",  "price": 220 } }

// Terminal events — exactly one, closing the stream. Status: independent of state events.
{ "type": "complete" }
{ "type": "aborted", "reason": "No candidates matched the requested trip" }
```

- **Envelope** (stable contract): `type` (`state`/`complete`/`aborted`), `slotId` (state only), `category`, `status` (`pending`/`failed`/`success` — state only), `reason` (human-readable, on `failed` and `aborted` only), `payload`.
- **slotId** — stable identifier of the stop slot the attempt belongs to; the load-bearing field. Frontend keeps one card per slot, replaces its contents on each success, removes a failed card or shows it with its reason. Syntax: `leg` for the travel leg, `d<day>-<role>` for destination days. Concrete roles (hotel / visit-N / meal-N boundaries) resolve in 06.
- **payload** — typed per category, minimal identify+display fields: travel `{ mode }`, hotel `{ id, name, price }`, activity `{ id, name, rating }`, restaurant `{ id, name }`, meal `{ type }`. Ranking-relevant extras ride in via 03's amenities decision; the envelope does not change when payload grows.
- **SSE arrival order is the ordering** — out-of-order impossible on one HTTP stream; no seq.
- **categories and status atoms** stay exactly as the glossary defines them (travel/hotel/activity/restaurant/meal; pending/failed/success).

Frontend contract summary: watch `slotId`s, render a card per slot, swap contents on success, remove or annotate on failure, stop on `complete`/`aborted`. Reason strings are display-ready; no machine-reason branching required.
