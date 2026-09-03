# 07 - Provider wiring: OpenAI SDK, OpenRouter, structured outputs, streaming

Type: research

## Question

Which OpenRouter free models support the features we need, and how is the OpenAI SDK wired for tool-calling, structured outputs, and streaming?

Settled: OpenAI SDK via OpenRouter free models, no LangChain; function/tool-calling, JSON-schema structured outputs, and token streaming are all required. This is a research ticket: surface the concrete list of free OpenRouter models that support tool-calling + structured outputs, the exact SDK/config to point at OpenRouter (base URL, model string), and note any streaming caveats for SSE bridging. Capture findings on a throwaway `research/provider-wiring` branch.

Blocked by: (none) — can run immediately in parallel.

## Answer

Primary model: `z-ai/glm-5.2:free` (tools + structured outputs + streaming, 256K). Fallback: `openrouter/free` router. Point the `openai` SDK at `https://openrouter.ai/api/v1` with the OpenRouter key in `apiKey`; send `response_format: { type: "json_schema", json_schema: {...} }` (best-effort strict on free models — validate in code). Stream by accumulating `delta.tool_calls` by `index`; skip `: OPENROUTER PROCESSING` comments and `reasoning` deltas before bridging to SSE. Full findings: `issues/07-findings.md` (committed on `research/provider-wiring`).

Status: resolved

