# 07 - Provider wiring: OpenAI SDK, OpenRouter, structured outputs, streaming

Type: research

## Question

Which OpenRouter free models support the features we need, and how is the OpenAI SDK wired for tool-calling, structured outputs, and streaming?

Settled: OpenAI SDK via OpenRouter free models, no LangChain; function/tool-calling, JSON-schema structured outputs, and token streaming are all required. This is a research ticket: surface the concrete list of free OpenRouter models that support tool-calling + structured outputs, the exact SDK/config to point at OpenRouter (base URL, model string), and note any streaming caveats for SSE bridging. Capture findings on a throwaway `research/provider-wiring` branch.

Blocked by: (none) — can run immediately in parallel.
