import OpenAI from 'openai';
import { config } from 'dotenv';

config();

// DeepSeek's API is OpenAI-compatible, so the openai SDK is used unchanged.
// DEEPSEEK_MODEL switches models (e.g. a newer "pro" model) without a code
// change. The agent loop retries a failed turn once on FALLBACK_MODEL.
export const PRIMARY_MODEL = process.env.DEEPSEEK_MODEL || 'deepseek-chat';
export const FALLBACK_MODEL = PRIMARY_MODEL;

let client;

/**
 * Lazily constructs the DeepSeek client, reading DEEPSEEK_API_KEY at call
 * time (not import time) so the server still boots with the key unset --
 * only requests that actually need the LLM fail, with a clear error.
 * @returns {OpenAI}
 */
export function getLlmClient() {
  if (client) return client;

  const apiKey = process.env.DEEPSEEK_API_KEY;
  if (!apiKey) {
    throw new Error('DEEPSEEK_API_KEY environment variable is not set');
  }

  client = new OpenAI({ baseURL: 'https://api.deepseek.com', apiKey });
  return client;
}

/**
 * One-shot, non-streaming chat call that must answer with a JSON object.
 * Used by the weather tips and the per-slot "change this" picker.
 * @param {string} system
 * @param {string} user
 * @returns {Promise<object>}
 */
export async function chatJson(system, user) {
  const res = await getLlmClient().chat.completions.create({
    model: PRIMARY_MODEL,
    response_format: { type: 'json_object' },
    messages: [
      { role: 'system', content: system },
      { role: 'user', content: user },
    ],
  });
  return JSON.parse(res.choices[0].message.content);
}
