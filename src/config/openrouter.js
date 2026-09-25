import OpenAI from 'openai';
import { config } from 'dotenv';

config();

// Primary: tools + structured outputs + streaming, 256K ctx. Fallback: the
// OpenRouter auto-router, tried once if the primary errors mid-loop.
export const PRIMARY_MODEL = 'z-ai/glm-5.2:free';
export const FALLBACK_MODEL = 'openrouter/free';

let client;

/**
 * Lazily constructs the OpenAI SDK client pointed at OpenRouter, reading
 * OPENROUTER_API_KEY at call time (not import time) so the rest of the app
 * can still boot with the key unset -- only a request that actually
 * reaches the itinerary route fails, with a clear error, instead of the
 * whole server refusing to start.
 * @returns {OpenAI}
 */
export function getOpenRouterClient() {
  if (client) return client;

  const apiKey = process.env.OPENROUTER_API_KEY;
  if (!apiKey) {
    throw new Error('OPENROUTER_API_KEY environment variable is not set');
  }

  client = new OpenAI({
    baseURL: 'https://openrouter.ai/api/v1',
    apiKey,
  });
  return client;
}
