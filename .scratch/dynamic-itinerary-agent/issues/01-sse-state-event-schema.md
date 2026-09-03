# 01 - Tile the SSE state-event schema

Type: grilling

## Question

What is the exact backend streaming contract the frontend consumes — the set of state event shapes and their ordering?

The frontend owns all card rendering and decides what to show, dim, replace, or delete from these events. The backend must stream a sequence of JSON objects, each carrying at least a `category` (travel, hotel, activity, restaurant, meal), a `status` atom (`pending`/`failed`/`success`, failures carrying a `reason`), and payload (candidate id/name, mode, travel time, etc.).

Settle: the full field set per event, the closed list of categories and status atoms, whether events are per-candidate or per-stop, and how a stream signals completion/abandon.

Blocked by: (none)
