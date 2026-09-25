# 09 - SSE transport bridging

Type: task

## Question

How is the OpenRouter/OpenAI stream bridged onto the SSE channel, and how is the upstream aborted on client disconnect?

Settled: state events stream as JSON over one SSE response (schema in 01); the OpenAI SDK streams tool_call deltas which we accumulate by index before emitting events (07). Open: the endpoint shape (POST /plan returning `text/event-stream`), how upstream cancellation maps onto a client disconnect (abort controller; `req.on('close')`), heartbeat/keepalive for idle stretches during LLM thinking, and error handling when the upstream errors mid-stream.

Blocked by: 01 (must bridge the settled event schema)

Status: pending

## Answer

(empty — not yet resolved)