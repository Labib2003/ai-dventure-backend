import { getLlmClient, PRIMARY_MODEL, FALLBACK_MODEL } from '../../config/llm.js';
import { TOOL_DEFINITIONS, makeToolHandlers } from './itinerary.tools.js';
import { RETRY_BOUND } from './itinerary.availability.js';
import { isAutoResolved } from './itinerary.skeleton.js';

const MAX_TURNS = 40;

/**
 * Builds the system prompt: states the goal, the LLM-actionable slot list
 * (travel/rest are annotated as already auto-resolved so the model doesn't
 * try to book them), the deterministic tag filter + allowed tiers, and the
 * retry/killswitch rule. Constraints are deterministic facts handed to the
 * model here; only candidate choice, retry/recovery, and narration are the
 * LLM's job (map.md's settled division of labor).
 */
function buildSystemPrompt({ slots, tagFilter, destinationCity, days, travelLeg, weatherSummary }) {
  const actionable = slots.filter((s) => !isAutoResolved(s.category));
  const slotList = actionable.map((s) => `${s.slotId} (${s.category})`).join(', ');

  return [
    'You are a travel-planning agent booking a single-destination itinerary by calling tools. Do not write the itinerary yourself -- only tool calls fill slots.',
    `Trip: ${days} day(s) in ${destinationCity.name}. Travel leg there: ${travelLeg.mode}, ${travelLeg.timeInMinutes} minutes -- already resolved by the backend, do not book it.`,
    `Deterministic visit-tag filter for this trip: primary tags [${tagFilter.primary.join(', ')}], secondary tags [${tagFilter.secondary.join(', ')}], allowed hotel/restaurant price tiers [${tagFilter.allowedTiers.join(', ')}]. Pass these exact values as the tags/allowedTiers arguments on every search_* call.`,
    `Slots you must fill, in order (the backend tracks which one is "current" internally -- you never supply a slotId, only candidateId/category/attempt/killswitch): ${slotList}. Any slot not in this list (travel/rest) is auto-resolved by the backend and needs no action from you.`,
    `For each slot: call the matching search_* tool, pick one candidate from the results, then call check_availability with that candidateId, the slot's category, and attempt starting at 1. If it fails, retry with attempt 2, and if needed attempt 3 with killswitch:true -- attempt 3 always succeeds server-side as a safety net, but still set killswitch:true on it. Never exceed ${RETRY_BOUND} attempts on one slot. You may pick a different candidate between attempts.`,
    'Narrate briefly in plain text as you plan -- this streams live to the user, so keep it short and conversational, like a travel planner thinking out loud. Do not narrate raw JSON or tool arguments.',
    'When every slot listed above has a recorded success, call finalize_itinerary to end the run. It returns an error listing anything still pending if you call it too early.',
    weatherSummary
      ? `Live weather forecast for the trip (slot ids start with d<day>-): \n${weatherSummary}\nOn severe-weather days prefer indoor (Historic/Culture) attractions over outdoor (Nature/Beach/Adventure) ones, and mention the weather briefly in your narration when it matters.`
      : null,
  ].filter(Boolean).join('\n');
}

/**
 * Accumulates streamed tool_call deltas by their `index` (per the OpenAI-
 * compatible fragmented tool-call streaming: name and arguments arrive
 * piecemeal across many chunks, keyed by position in the assistant turn,
 * not by a stable id present on every fragment).
 */
function accumulateToolCallDelta(acc, toolCallDeltas) {
  for (const fragment of toolCallDeltas || []) {
    const i = fragment.index ?? 0;
    if (!acc[i]) {
      acc[i] = { id: fragment.id || `call_${i}`, type: 'function', function: { name: '', arguments: '' } };
    } else if (fragment.id) {
      acc[i].id = fragment.id;
    }
    if (fragment.function?.name) acc[i].function.name += fragment.function.name;
    if (fragment.function?.arguments) acc[i].function.arguments += fragment.function.arguments;
  }
}

/**
 * Runs one streamed chat-completion turn. Forwards non-tool-call
 * `delta.content` fragments to `emit` as narration events as they arrive
 * (not batched), accumulates tool-call fragments, and intentionally drops
 * `delta.reasoning` entirely -- it's model-internal scratch space, not
 * user-facing narration, and was never part of the SSE contract.
 */
async function runTurn({ client, model, messages, emit, signal }) {
  const stream = await client.chat.completions.create(
    { model, messages, tools: TOOL_DEFINITIONS, stream: true },
    { signal },
  );

  const toolCallAcc = {};
  let finishReason = null;
  let content = '';

  for await (const chunk of stream) {
    const choice = chunk.choices?.[0];
    if (!choice) continue;
    const delta = choice.delta || {};

    if (delta.content) {
      content += delta.content;
      emit({ type: 'narration', text: delta.content });
    }
    if (delta.tool_calls) {
      accumulateToolCallDelta(toolCallAcc, delta.tool_calls);
    }
    if (choice.finish_reason) finishReason = choice.finish_reason;
  }

  const toolCalls = Object.keys(toolCallAcc)
    .sort((a, b) => Number(a) - Number(b))
    .map((i) => toolCallAcc[i]);

  return { finishReason, toolCalls, content };
}

/**
 * travel/rest slots never go through the LLM/tools: the driver synthesizes
 * their instant pending->success pair itself the moment the cursor reaches
 * one, advancing past as many as sit consecutively (e.g. a day's `rest`
 * slot right after its dinner slot succeeds).
 */
function autoResolveLeadingSlots(ctx, travelLeg) {
  while (ctx.cursor < ctx.slots.length) {
    const slot = ctx.slots[ctx.cursor];
    if (!isAutoResolved(slot.category)) break;

    const payload = slot.category === 'travel' ? { mode: travelLeg.mode } : { label: 'Rest at the hotel' };

    ctx.emit({ type: 'state', slotId: slot.slotId, category: slot.category, status: 'pending', payload });
    ctx.emit({ type: 'state', slotId: slot.slotId, category: slot.category, status: 'success', payload });
    ctx.slotResults.set(slot.slotId, { status: 'success', payload });
    ctx.cursor += 1;
  }
}

/**
 * Runs the full ReAct loop for one itinerary-generation request, streaming
 * state/narration events via `emit` as it goes. Ends when the model calls
 * finalize_itinerary successfully, when the turn budget is exhausted, or
 * when the client disconnects (via `signal`) or the upstream call fails
 * unrecoverably (after one fallback-model retry).
 * @param {object} params
 * @param {Array<{slotId: string, category: string}>} params.slots - buildSlotSkeleton output
 * @param {{primary: string[], secondary: string[], allowedTiers: string[]}} params.tagFilter
 * @param {string} params.destinationCityId
 * @param {{name: string}} params.destinationCity
 * @param {number} params.days
 * @param {{mode: string, timeInMinutes: number}} params.travelLeg
 * @param {string} [params.weatherSummary] - per-day forecast lines, omitted when weather is unavailable
 * @param {(event: object) => void} params.emit
 * @param {AbortSignal} params.signal
 * @returns {Promise<{outcome: 'complete'} | {outcome: 'aborted', reason: string}>}
 */
export async function runItineraryAgent({ slots, tagFilter, destinationCityId, destinationCity, days, travelLeg, weatherSummary, emit, signal }) {
  const ctx = {
    slots,
    slotResults: new Map(),
    cursor: 0,
    usedAttractionIds: new Set(),
    candidateCache: new Map(),
    destinationCityId,
    finalized: false,
    emit,
  };
  const handlers = makeToolHandlers(ctx);

  autoResolveLeadingSlots(ctx, travelLeg);
  if (ctx.finalized || ctx.cursor >= slots.length) {
    // Degenerate case: an all-auto-resolved skeleton (shouldn't happen in
    // practice since `hotel` is always present, but stay correct anyway).
    return { outcome: 'complete' };
  }
  if (signal.aborted) return { outcome: 'aborted', reason: 'Client disconnected' };

  const client = getLlmClient();
  const messages = [
    { role: 'system', content: buildSystemPrompt({ slots, tagFilter, destinationCity, days, travelLeg, weatherSummary }) },
  ];

  let model = PRIMARY_MODEL;
  let usedFallback = false;

  for (let turn = 0; turn < MAX_TURNS; turn++) {
    if (signal.aborted) return { outcome: 'aborted', reason: 'Client disconnected' };
    if (ctx.finalized) break;

    let result;
    try {
      result = await runTurn({ client, model, messages, emit, signal });
    } catch (err) {
      if (signal.aborted) return { outcome: 'aborted', reason: 'Client disconnected' };
      if (!usedFallback) {
        usedFallback = true;
        model = FALLBACK_MODEL;
        turn -= 1; // retry this same turn against the fallback model, doesn't consume budget
        continue;
      }
      console.error('Itinerary agent upstream error:', err);
      return { outcome: 'aborted', reason: 'The planning service is temporarily unavailable, please try again' };
    }

    messages.push({
      role: 'assistant',
      content: result.content || null,
      tool_calls: result.toolCalls.length > 0 ? result.toolCalls : undefined,
    });

    if (result.finishReason === 'tool_calls' && result.toolCalls.length > 0) {
      for (const call of result.toolCalls) {
        const handler = handlers[call.function.name];
        let toolResult;
        if (!handler) {
          toolResult = { error: `Unknown tool: ${call.function.name}` };
        } else {
          let args;
          try {
            args = call.function.arguments ? JSON.parse(call.function.arguments) : {};
          } catch {
            args = undefined;
          }
          toolResult = args === undefined
            ? { error: 'Could not parse tool arguments as JSON' }
            : await handler(args);
        }
        messages.push({ role: 'tool', tool_call_id: call.id, content: JSON.stringify(toolResult) });

        autoResolveLeadingSlots(ctx, travelLeg);
      }
      continue;
    }

    if (!ctx.finalized) {
      // Model stopped without a tool call and without finalizing -- nudge
      // it rather than silently ending the run early.
      messages.push({
        role: 'user',
        content: 'Continue: call the next tool for the current slot, or finalize_itinerary if every listed slot already has a recorded success.',
      });
    }
  }

  if (ctx.finalized) return { outcome: 'complete' };
  return { outcome: 'aborted', reason: 'Planning took too long, please try again' };
}
