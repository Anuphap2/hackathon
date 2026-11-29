import type { WorkerEnv } from '../env.js';
import { getEnvValue } from '../env.js';

/**
 * OpenAI-compatible chat-completions provider used for TEXT GENERATION only
 * (Agent 2 mission synthesis + critic, Agent 3 proof feedback).
 * Research (Gemini google_search) and TTS are not affected.
 *
 * Priority: OPENROUTER_API_KEY -> GROQ_API_KEY -> none (callers fall back to Gemini / cache).
 */
export interface ChatProvider {
  name: 'openrouter' | 'groq';
  url: string;
  apiKey: string;
  model: string;
  extraHeaders: Record<string, string>;
}

export const DEFAULT_CHAT_MODEL = 'openai/gpt-oss-20b';

/** OpenRouter is used with FREE models only (price 0). Paid slugs are replaced unless explicitly allowed. */
export const DEFAULT_OPENROUTER_FREE_MODEL = 'nvidia/nemotron-3-ultra-550b-a55b:free';

export function pickOpenRouterModel(requested: string | undefined, allowPaid: boolean): string {
  const model = requested?.trim();
  if (!model) return DEFAULT_OPENROUTER_FREE_MODEL;
  if (model.endsWith(':free') || allowPaid) return model;
  console.warn(
    `[chatProvider] OPENROUTER_MODEL "${model}" is not a :free model; using ${DEFAULT_OPENROUTER_FREE_MODEL} instead (set OPENROUTER_ALLOW_PAID=true to override).`
  );
  return DEFAULT_OPENROUTER_FREE_MODEL;
}

export function resolveChatProvider(
  env: WorkerEnv | undefined,
  defaultModel: string = DEFAULT_CHAT_MODEL
): ChatProvider | null {
  const openRouterKey = getEnvValue(env, 'OPENROUTER_API_KEY');
  if (openRouterKey) {
    return {
      name: 'openrouter',
      url: 'https://openrouter.ai/api/v1/chat/completions',
      apiKey: openRouterKey,
      // free-only guard: never fall through to a paid model by accident
      model: pickOpenRouterModel(
        getEnvValue(env, 'OPENROUTER_MODEL'),
        getEnvValue(env, 'OPENROUTER_ALLOW_PAID') === 'true'
      ),
      // optional app attribution headers recommended by OpenRouter
      extraHeaders: {
        'HTTP-Referer': getEnvValue(env, 'OPENROUTER_SITE_URL') || 'https://github.com/Anuphap2/hackathon',
        'X-Title': '1st-ep'
      }
    };
  }

  const groqKey = getEnvValue(env, 'GROQ_API_KEY');
  if (groqKey) {
    return {
      name: 'groq',
      url: 'https://api.groq.com/openai/v1/chat/completions',
      apiKey: groqKey,
      model: getEnvValue(env, 'GROQ_MODEL') || defaultModel,
      extraHeaders: {}
    };
  }

  return null;
}

/**
 * Free OpenRouter models are slower than Groq (measured: ~4s for a short Thai reply, 15-20s+ for a full mission JSON),
 * so give them a longer budget than the Groq-tuned defaults. OPENROUTER_TIMEOUT_MS overrides.
 */
export function chatTimeoutMs(provider: ChatProvider, baseMs: number, env?: WorkerEnv): number {
  if (provider.name !== 'openrouter') return baseMs;
  const configured = Number(getEnvValue(env, 'OPENROUTER_TIMEOUT_MS'));
  const budget = Number.isFinite(configured) && configured > 0 ? configured : 35000;
  return Math.max(baseMs, budget);
}

/** Reasoning models spend tokens on thinking first; leave room so Thai output is not cut off. */
export function chatMaxTokens(provider: ChatProvider, groqTuned: number): number {
  return provider.name === 'openrouter' ? Math.max(groqTuned, groqTuned * 3) : groqTuned;
}

export function chatHeaders(provider: ChatProvider): Record<string, string> {
  return {
    'Content-Type': 'application/json',
    Authorization: `Bearer ${provider.apiKey}`,
    ...provider.extraHeaders
  };
}
