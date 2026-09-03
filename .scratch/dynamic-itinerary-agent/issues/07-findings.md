# 07 - Findings: Free OpenRouter models, OpenAI SDK wiring, structured outputs, streaming

Research ticket. All claims verified against primary sources: OpenRouter docs (api-reference, guides), the live OpenRouter Models API (`https://openrouter.ai/api/v1/models`, queried 2026-09-04), and per-model provider pages. No application code was written.

---

## 1. Free OpenRouter models with tool calling + structured outputs

### Method

Used the live Models API to enumerate all models whose `pricing.prompt == "0"` and `pricing.completion == "0"` (i.e. `:free`), then cross-referenced each model's `supported_parameters` for both `tools` (function calling) and `structured_outputs`. Support is declared per endpoint, not just per model — a model may be served by multiple providers where only some support structured outputs. The `supported_parameters` list on each model reflects what OpenRouter will honor on that model.

### Candidate models originally listed in the ticket — status as of today

| Candidate | Free today? | Supports `tools` | Supports `structured_outputs` |
|---|---|---|---|
| `meta-llama/llama-3.3-70b-instruct` | No free variant | Yes (paid) | Yes (paid) |
| `meta-llama/llama-3.1-8b-instruct` | No free variant | Yes (paid) | Yes (paid) |
| `google/gemma-4-31b-it:free` | Yes | Yes | **No** (only `response_format`, not `structured_outputs`) |
| `google/gemma-4-26b-a4b-it:free` | Yes | Yes | **No** (only `response_format`, not `structured_outputs`) |
| `mistralai/mistral-*` variants | **No free variants** (all paid) | — | — |

Key caveat: the 2025-era list of "usual suspect" free models (Llama 3.3 70B, Llama 3.1 8B, Mistral 7B) **no longer have free variants**. As of mid-2026, DeepSeek, Mistral, and Google Gemini have zero free models on OpenRouter and only some Gemma variants remain free. The ticket's original candidate list is largely stale. (Verified against the July 2026 roundup and the live Models API.)

### Concrete shortlist: free models with BOTH `tools` AND `structured_outputs` (verified live, 2026-09-04)

Only 4 individual free models satisfy both constraints today:

| Model slug | Context | `tools` | `structured_outputs` | Streamable free? |
|---|---|---|---|---|
| `z-ai/glm-5.2:free` | 256K | Yes | Yes | Yes |
| `nvidia/nemotron-3-super-120b-a12b:free` | 262K | Yes | Yes | Yes |
| `dots-studio/dots-3-note-preview:free` | 512K | Yes | Yes | Yes |
| `liquid/lfm-2.5-2.6b:free` | 66K / 8K max completion | Yes | Yes | Yes |

Plus the router `openrouter/free` (Free Models Router) which advertises tools + structured outputs and picks a random free model per request (filters by requested capabilities), but does **not** let you pin a model.

### Caveats

- **`liquid/lfm-2.5-2.6b:free`** — only 2.6B params, tiny max completion (8192 tokens). Fine for small extracts; weak for a full itinerary. Vendor advises against knowledge-heavy or complex agentic tasks. Good only as an emergency fallback.
- **`dots-studio/dots-3-note-preview:free`** — going away **September 30, 2026** (expiration notice on its page). Do not build a demo on it in September 2026.
- **Gemma 4 free variants** (`google/gemma-4-31b-it:free`, `google/gemma-4-26b-a4b-it:free`) support `tools` + `response_format` but **NOT** `structured_outputs` — usable for JSON-mode fallback but not strict schema.
- **`openrouter/free`** is a random-selection router, so the response model varies per request; unsuitable when you need deterministic tool+structure behavior, but a good catch-all.
- Free endpoints are **heavily rate-limited** and may be temporarily unavailable. Always treat free tier as best-effort.

Sources:
- OpenRouter Models API: `https://openrouter.ai/api/v1/models` (live query 2026-09-04)
- Free Models collection: https://openrouter.ai/collections/free-models (rankings updated Sept 2026)
- Free Variant doc: https://openrouter.ai/docs/guides/routing/model-variants/free
- Model pages for each free model (per-model `supported_parameters`).

---

## 2. OpenAI SDK config for OpenRouter

### Correct configuration (Node.js / openai npm package)

```ts
import OpenAI from "openai";

const openai = new OpenAI({
  baseURL: "https://openrouter.ai/api/v1",   // REQUIRED — point at OpenRouter
  apiKey: process.env.OPENROUTER_API_KEY,     // OpenRouter API key, not OpenAI
  defaultHeaders: {
    // Optional. Not required for functionality; used for leaderboard/app attribution.
    "HTTP-Referer": "<YOUR_SITE_URL>",           // Optional
    "X-OpenRouter-Title": "<YOUR_SITE_NAME>",    // Optional
  },
});
```

### Model string

Set `model` to the full OpenRouter route slug, including the free variant suffix:

```ts
const completion = await openai.chat.completions.create({
  model: "z-ai/glm-5.2:free",          // or any :free route
  messages: [...],
});
```

Do **not** use `openai/gpt-...` or `gpt-4o-mini` etc. unless you intentionally want a paid route on OpenRouter. The `model` string must be an OpenRouter route/path.

### Auth

- Pass the OpenRouter key via the `apiKey` option. The SDK sets `Authorization: Bearer <key>` automatically.
- Raw `curl`/fetch equivalent: header `Authorization: Bearer <OPENROUTER_API_KEY>`. You can also set the key directly in the `Authorization` header if using fetch.

### Headers

`HTTP-Referer` and `X-OpenRouter-Title` (also accepted as `X-Title`) are **optional**. They only affect leaderboard/app attribution — they do not gate requests. It is safe to omit them for a demo.

Sources:
- OpenRouter OpenAI SDK doc: https://openrouter.ai/docs/guides/community/openai-sdk (exact TS snippet uses `baseURL: "https://openrouter.ai/api/v1"`, `apiKey`, `defaultHeaders`)
- OpenRouter Auth doc: https://openrouter.ai/docs/api_reference/authentication
- Headers doc: https://openrouter.ai/docs/api_reference/overview ("Headers" section: HTTP-Referer, X-OpenRouter-Title, X-OpenRouter-Categories — all optional)

---

## 3. Structured outputs via the OpenAI SDK against OpenRouter

OpenRouter's `/api/v1/chat/completions` is OpenAI-compatible and passes `response_format` through. Two modes:

- `{ type: "json_object" }` — basic JSON mode (model returns any valid JSON).
- `{ type: "json_schema", json_schema: { ... } }` — strict schema mode.

### The `openai` npm package

The `openai` Chat Completions API supports `response_format` as a first-class param. You can request a strict schema directly:

```ts
const completion = await openai.chat.completions.create({
  model: "z-ai/glm-5.2:free",
  response_format: {
    type: "json_schema",
    json_schema: {
      name: "itinerary",
      strict: true,
      schema: { /* your JSON Schema object */ },
    },
  },
  messages: [...],
});
```

### Does the `openai` package's `withStructuredOutput` / parsing helpers work?

- `client.chat.completions.parse()` with `zodResponseFormat()` / `standardResponseFormat()` sends `response_format: { type: "json_schema", json_schema: { ... } }` to the wire. OpenRouter's compat endpoint accepts this shape, so **parsing helpers do work against OpenRouter** as long as the chosen model supports `structured_outputs`. The SDK just annotates the parsed result on `message.parsed`.
- `client.beta.chat.completions.parse` and the older `withStructuredOutput` utilize the same `response_format` payload under the hood. They work provided the route supports structured outputs.
- **Known caveat**: `strict: true` enforcement is *best-effort on OpenRouter*. Per OpenRouter's structured-output docs, "Enforcement varies by provider: some guarantee schema-conforming output, while others translate your schema into their own structured-output format or treat it as a strong hint." For a free model, treat the output as *strongly guided but optionally verify* — consider a `.validate`-style re-parse in your code (the `openai` parser already does this if you use `parse`).
- If a model does **not** list `structured_outputs` (e.g. the free Gemma variants), OpenRouter may still accept `response_format` (they list `response_format`) and treat it as JSON-mode — i.e. a looser guarantee. That is the "fall back to JSON mode" path.

### Routing guard

To ensure OpenRouter only sends your request to an endpoint that supports structured outputs, set in provider preferences:

```js
provider: {
  require_parameters: true,   // only route to endpoints supporting ALL requested params
}
```

...and include `response_format` with `type: "json_schema"` in the request. OpenRouter will then reject rather than silently serve a model that can't honor it.

Sources:
- OpenRouter Structured Outputs: https://openrouter.ai/docs/guides/features/structured-outputs (response_format shape, strict caveat, streaming support, provider caveat)
- openai-node structured outputs docs: https://github.com/openai/openai-node/blob/main/docs/structured-outputs.md (`chat.completions.parse`, `zodResponseFormat`, `message.parsed`)

---

## 4. Streaming + SSE bridging

### Confirmed: streaming works against OpenRouter

`stream: true` on the Chat Completions endpoint streams SSE for **all models** (OpenRouter normalizes to OpenAI shape). The `openai` package surfaces this as an async iterable:

```ts
const stream = await openai.chat.completions.create({
  model: "z-ai/glm-5.2:free",
  messages: [...],
  stream: true,
});

for await (const chunk of stream) {
  const delta = chunk.choices?.[0]?.delta;
  if (delta?.content) { /* text delta */ }
  if (delta?.tool_calls) { /* tool-call deltas */ }
}
```

### SSE payload shape (OpenRouter normalizes it)

- Each SSE line is `data: {json}` with a `choices[0].delta` object containing `content` (string|null) and/or `tool_calls`.
- `content: null` in a chunk often marks a tool-call-only delta.
- OpenRouter occasionally sends **comment** keep-alive lines `: OPENROUTER PROCESSING` — spec-valid SSE comments that must be skipped before JSON.parse (unhandled they crash hand-rolled parsers). The `openai` package and `eventsource-parser` handle this for you.
- At stream end, OpenRouter sends a **usage chunk** just before `[DONE]` with a non-empty `choices` array (a content-free delta repeating `finish_reason`). Treat `finish_reason` appearing twice as normal; it's an accounting frame.
- The `usage` object arrives once, in that final chunk.

### Streaming tool calls — accumulation caveat (important)

When a model streams tool calls, `delta.tool_calls` arrives as **incremental fragments**, not a complete tool call:

```js
// chunk 1: delta.tool_calls = [{ index: 0, function: { name: "search_places", arguments: "" } }]
// chunk 2: delta.tool_calls = [{ index: 0, function: { arguments: "{\"query\":" } }]
// chunk 3: delta.tool_calls = [{ index: 0, function: { arguments: "\"paris\"}" } }]
```

You **must accumulate by `index`**:

```ts
const toolCalls = [];       // array of tool_calls being accumulated
for await (const chunk of stream) {
  const tc = chunk.choices[0]?.delta?.tool_calls;
  if (!tc?.length) continue;
  for (const call of tc) {
    const idx = call.index;
    toolCalls[idx] ??= { id: call.id ?? "", function: { name: "", arguments: "" } };
    if (call.id)                         toolCalls[idx].id = call.id;
    if (call.function?.name)             toolCalls[idx].function.name = call.function.name;
    if (call.function?.arguments)        toolCalls[idx].function.arguments += call.function.arguments;
  }
}
// after stream done + finish_reason === "tool_calls":
// JSON.parse(toolCalls[i].function.arguments)
```

Then feed the completed tool call the same way you would for a non-streamed `tool_calls` array.

### Bridging to an SSE channel

To relay to a client:

1. Write SSE headers (`Content-Type: text/event-stream`, etc.) on the down-channel.
2. Iterate the OpenAI stream; for each chunk `write \`data: ${JSON.stringify(chunk)}\n\n\``.
3. On `finish_reason === "tool_calls"` you may either (a) forward the fragments as-is and let the client accumulate, or (b) buffer server-side, execute the tool, and send a second pass. Since the tickets use a kill-switch/RNG decision flow, buffering tool-call deltas server-side and forwarding only text deltas is often simpler.
4. On stream end, send `data: [DONE]\n\n` and close.

### Mixed content caveat

Some free models (especially reasoning-tuned ones like GLM 5.2) may emit reasoning tokens in a `reasoning` field and `content` interleaved. On OpenRouter these are separated into `reasoning` vs `content` deltas — you typically forward only `content` deltas and drop `reasoning`.

Sources:
- OpenRouter Streaming (api_reference): https://openrouter.ai/docs/api_reference/streaming
- OpenRouter tool-calling (client tools): https://openrouter.ai/docs/guides/features/tool-calling (streaming tool-call example accumulates by reading `data.choices[0].delta.tool_calls`)
- OpenRouter request schema (delta / StreamingChoice shape): https://openrouter.ai/docs/api_reference/overview

---

## 5. Verdict

### Primary: `z-ai/glm-5.2:free`

GLM 5.2 is the strongest free pick in September 2026 for this itinerary demo: it supports `tools` AND `structured_outputs` AND streaming, has a large 256K context, ~100 tok/s throughput, 99.6% availability over 3 days, and is one of the highest-performing free models overall (released Jun 2026, actively used by agentic apps). It is not expiring and is hosted by many providers with fallback routing. Reasoning-tuned — good for multi-step "pick the itinerary" tool orchestration.

Caveat: it will emit `reasoning` deltas; drop those when bridging to SSE.

### Fallback: `openrouter/free` router

If `glm-5.2:free` is rate-limited or unavailable, route to `openrouter/free` — OpenRouter's auto-router that filters free models by required capabilities (`tools`, `structured_outputs`) and picks an available one per request. Costs nothing, self-heals as free models rotate out, but the selected model varies per call (read `response.model`).

Alternative explicit fallback two: `nvidia/nemotron-3-super-120b-a12b:free` (supports tools + structured outputs + streaming, 262K context) — solid explicit route if you need a deterministic slug, though its 3-day availability (73.31%) has been flaky. `liquid/lfm-2.5-2.6b:free` remains-but weak (2.6B, 8K completion). `dots-studio/dots-3-note-preview:free` is excluded (expires Sept 30 2026).

### Exact SDK snippet to point at OpenRouter

```ts
import OpenAI from "openai";

const openai = new OpenAI({
  baseURL: "https://openrouter.ai/api/v1",
  apiKey: process.env.OPENROUTER_API_KEY,   // OpenRouter key
  // defaultHeaders: { HTTP-Referer, X-OpenRouter-Title }  // optional
});

// Streaming with structured output against a free model:
const stream = await openai.chat.completions.create({
  model: "z-ai/glm-5.2:free",               // PRIMARY
  // model: "openrouter/free",              // FALLBACK router
  messages: [{ role: "user", content: "Plan a 3-day Paris itinerary" }],
  tools: [ /* itinerary planning tools */ ],
  stream: true,
  response_format: {
    type: "json_schema",
    json_schema: {
      name: "itinerary",
      strict: true,
      schema: { /* your JSON Schema */ },
    },
  },
});
```

---

## Gist

For the itinerary demo, run the OpenAI SDK pointed at OpenRouter via `baseURL: "https://openrouter.ai/api/v1"` and the OpenRouter key through `apiKey`. The ticket's original free candidates (Llama 3.3 70B, Llama 3.1 8B, Mistral 7B) no longer have free variants — today only four individual free models support both tool calling and structured outputs: `z-ai/glm-5.2:free`, `nvidia/nemotron-3-super-120b-a12b:free`, `dots-studio/dots-3-note-preview:free` (expires end of Sept), and `liquid/lfm-2.5-2.6b:free` (small). Use **`z-ai/glm-5.2:free`** as the primary (tools + strict `json_schema` structured outputs + SSE streaming, ~100 tok/s, 99.6% availability) and **`openrouter/free`** as the fallback router (auto-selects a capable free model). Structured outputs are requested with the standard OpenAI `response_format: { type: "json_schema", json_schema: {...} }`; OpenRouter passes it through as a strong hint — strict conformance varies by provider, so validate/parse in code (e.g. `crosshair.completions.parse` with a Zod schema). Streaming works for all models on `/v1/chat/completions`; accumulate `delta.tool_calls` fragments by `index`, skip the `: OPENROUTER PROCESSING` keep-alive comments, and drop `reasoning` deltas when bridging to SSE.