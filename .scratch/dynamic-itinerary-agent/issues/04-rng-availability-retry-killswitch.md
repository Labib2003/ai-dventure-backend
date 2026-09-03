# 04 - Design the RNG availability, bounded retry, and killswitch

Type: prototype

## Question

What is the exact algorithm for the demo availability RNG, the retry bound, and the killswitch behavior?

Settled: availability is a pure demo simulation; a hotel may deny a room tier, an attraction may be closed/overbooked on a day; retry is bounded; on the last-resort attempt the agent passes the killswitch flag true to short-circuit the RNG so that attempt succeeds. Open: the probability profile (how often denials occur so the demo shows failures but still completes), the retry bound number, and the exact tool/argument signature for the availability check and killswitch.

Blocked by: 03 (needs the tool/candidate flow shape)
