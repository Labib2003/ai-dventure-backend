import { checkPreconditions } from './itinerary.preconditions.js';
import { buildTagFilter, REASONS, BUDGETS } from './itinerary.constants.js';
import { buildSlotSkeleton } from './itinerary.skeleton.js';
import { runItineraryAgent } from './itinerary.agent.js';
import { findReplacement, REPLACEABLE } from './itinerary.replace.js';
import { getCityForecast, tripForecast, summarizeForPrompt } from '../weather/weather.service.js';

const HEARTBEAT_CHECK_MS = 3000;
const HEARTBEAT_IDLE_MS = 12000;
const DATE_RE = /^\d{4}-\d{2}-\d{2}$/;

function validateBody(body) {
  const { startCityId, destinationCityId, days, reason, budget, adults, infants, startDate } = body || {};

  if (!startCityId || typeof startCityId !== 'string') return 'startCityId is required';
  if (!destinationCityId || typeof destinationCityId !== 'string') return 'destinationCityId is required';
  if (startCityId === destinationCityId) return 'startCityId and destinationCityId must be different';
  if (!Number.isInteger(days) || days < 1 || days > 30) return 'days must be an integer between 1 and 30';
  if (!REASONS.includes(reason)) return `reason must be one of: ${REASONS.join(', ')}`;
  if (!BUDGETS.includes(budget)) return `budget must be one of: ${BUDGETS.join(', ')}`;
  if (!Number.isInteger(adults) || adults < 1) return 'adults must be an integer >= 1';
  if (!Number.isInteger(infants) || infants < 0) return 'infants must be an integer >= 0';
  if (startDate !== undefined && !(typeof startDate === 'string' && DATE_RE.test(startDate))) return 'startDate must be YYYY-MM-DD';
  return null;
}

export const itineraryController = {
  /**
   * POST /api/itinerary/generate -- public. Validates the body and runs
   * preconditions BEFORE writing any response headers, so a bad request
   * (unknown city, no route between cities, empty destination inventory)
   * is a plain 400/404 JSON error via the normal errorHandler path and no
   * SSE stream ever opens. Only once preconditions pass does this switch
   * to `text/event-stream` and hand off to the ReAct agent loop.
   */
  async generate(req, res, next) {
    const validationError = validateBody(req.body);
    if (validationError) {
      return res.status(400).json({ error: validationError });
    }

    const { startCityId, destinationCityId, days, reason, budget, infants, startDate } = req.body;

    let preconditionResult;
    try {
      preconditionResult = await checkPreconditions({ startCityId, destinationCityId });
    } catch (err) {
      return next(err);
    }
    const { destinationCity, travelConnector } = preconditionResult;

    // Weather makes the agent weather-aware but is never required: a
    // missing city coordinate or a provider outage just plans without it.
    let weatherSummary;
    try {
      const forecast = await getCityForecast(destinationCity);
      const trip = tripForecast(forecast.daily, startDate || forecast.daily[0].date, days);
      weatherSummary = summarizeForPrompt(trip) || undefined;
    } catch (err) {
      console.warn('Planning without weather:', err.message);
    }

    res.writeHead(200, {
      'Content-Type': 'text/event-stream',
      'Cache-Control': 'no-cache',
      Connection: 'keep-alive',
      'X-Accel-Buffering': 'no',
    });
    res.flushHeaders();

    const travelLeg = { mode: travelConnector.mode, timeInMinutes: travelConnector.timeInMinutes };
    const tagFilter = buildTagFilter({ reason, budget, infants });
    const slots = buildSlotSkeleton(days, travelLeg.timeInMinutes);

    let lastEventAt = Date.now();
    const emit = (event) => {
      lastEventAt = Date.now();
      res.write(`data: ${JSON.stringify(event)}\n\n`);
    };

    emit({ type: 'plan', travelLeg, slots });

    const heartbeat = setInterval(() => {
      if (Date.now() - lastEventAt >= HEARTBEAT_IDLE_MS) {
        res.write(': heartbeat\n\n');
        lastEventAt = Date.now();
      }
    }, HEARTBEAT_CHECK_MS);

    // Shared AbortController: a client disconnect (req 'close') cancels
    // both the outbound OpenAI call and the agent loop's own continuation
    // check, so nothing keeps running for a socket nobody is reading.
    const abortController = new AbortController();
    req.on('close', () => abortController.abort());

    try {
      const result = await runItineraryAgent({
        slots,
        tagFilter,
        destinationCityId,
        destinationCity,
        days,
        travelLeg,
        weatherSummary,
        emit,
        signal: abortController.signal,
      });

      if (result.outcome === 'complete') {
        emit({ type: 'complete' });
      } else {
        emit({ type: 'aborted', reason: result.reason });
      }
    } catch (err) {
      console.error('Itinerary agent crashed:', err);
      if (!res.writableEnded) {
        emit({ type: 'aborted', reason: 'Unexpected server error, please try again' });
      }
    } finally {
      clearInterval(heartbeat);
      res.end();
    }
  },

  /**
   * POST /api/itinerary/replace -- public. Swaps one booked slot for an
   * alternative matching a free-text request ("something indoors"), chosen
   * by the LLM from the destination's inventory. Returns the same payload
   * shape the SSE `state` events carry, so the UI updates the card in place.
   */
  async replace(req, res, next) {
    try {
      const { destinationCityId, category, currentId, excludeIds, request, reason, budget, infants } = req.body || {};
      if (!destinationCityId || typeof destinationCityId !== 'string') return res.status(400).json({ error: 'destinationCityId is required' });
      if (!REPLACEABLE.includes(category)) return res.status(400).json({ error: `category must be one of: ${REPLACEABLE.join(', ')}` });
      if (typeof request !== 'string' || !request.trim() || request.length > 300) return res.status(400).json({ error: 'request must be 1-300 characters' });
      if (!REASONS.includes(reason)) return res.status(400).json({ error: `reason must be one of: ${REASONS.join(', ')}` });
      if (!BUDGETS.includes(budget)) return res.status(400).json({ error: `budget must be one of: ${BUDGETS.join(', ')}` });
      if (excludeIds !== undefined && !(Array.isArray(excludeIds) && excludeIds.every((id) => typeof id === 'string'))) {
        return res.status(400).json({ error: 'excludeIds must be an array of ids' });
      }

      const result = await findReplacement({
        destinationCityId,
        category,
        currentId,
        excludeIds: excludeIds ?? [],
        request: request.trim(),
        tagFilter: buildTagFilter({ reason, budget, infants: Number.isInteger(infants) ? infants : 0 }),
      });
      res.json(result);
    } catch (err) {
      next(err);
    }
  },
};
