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
  /** OpenRouter only: the hosts allowed to serve the model, tried in this order. */
  hosts?: string[];
}

export const DEFAULT_CHAT_MODEL = 'openai/gpt-oss-20b';

/** Primary OpenRouter model used by default; opt into free-only mode with OPENROUTER_ALLOW_PAID=false. */
export const DEFAULT_OPENROUTER_MODEL = 'meta/muse-spark-1.3-contributor';
const FALLBACK_OPENROUTER_FREE_MODEL = 'nvidia/nemotron-3.5-super-vl:free';

export function pickOpenRouterModel(requested: string | undefined, freeOnly: boolean): string {
  const model = requested?.trim();
  if (!model) return freeOnly ? FALLBACK_OPENROUTER_FREE_MODEL : DEFAULT_OPENROUTER_MODEL;
  if (!freeOnly || model.endsWith(':free')) return model;
  console.warn(
    `[chatProvider] OPENROUTER_MODEL "${model}" is not a :free model; using ${FALLBACK_OPENROUTER_FREE_MODEL} instead (remove OPENROUTER_ALLOW_PAID=false to override).`
  );
  return FALLBACK_OPENROUTER_FREE_MODEL;
}

export function resolveChatProvider(
  env: WorkerEnv | undefined,
  defaultModel: string = DEFAULT_CHAT_MODEL
): ChatProvider | null {
  const openRouterKey = getEnvValue(env, 'OPENROUTER_API_KEY');
  if (openRouterKey) {
    const hosts = (getEnvValue(env, 'OPENROUTER_PROVIDER') ?? '')
      .split(',')
      .map((slug) => slug.trim())
      .filter(Boolean);
    return {
      ...(hosts.length > 0 ? { hosts } : {}),
      name: 'openrouter',
      url: 'https://openrouter.ai/api/v1/chat/completions',
      apiKey: openRouterKey,
      model: pickOpenRouterModel(
        getEnvValue(env, 'OPENROUTER_MODEL'),
        getEnvValue(env, 'OPENROUTER_ALLOW_PAID') === 'false'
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
  return provider.name === 'openrouter' ? Math.min(groqTuned * 3, 6000) : groqTuned;
}

/**
 * Provider-appropriate reasoning settings.
 * - Nemotron free models allow `effort: 'none'` so JSON synthesis does not burn output tokens on thinking.
 * - Meta Muse Spark endpoints reject `effort: 'none'` (HTTP 400), requiring at least `'minimal'`.
 */
export function chatReasoningConfig(
  provider: ChatProvider,
  purpose: 'synthesis' | 'feedback' = 'synthesis'
): Record<string, unknown> {
  if (provider.name === 'groq') {
    return { reasoning_effort: purpose === 'feedback' ? 'low' : 'medium' };
  }
  const requiresReasoning = /^meta\/muse-/i.test(provider.model);
  const effort = requiresReasoning
    ? 'minimal'
    : purpose === 'feedback'
      ? 'low'
      : 'none';
  return { reasoning: { effort } };
}

/** Pins OpenRouter to the configured hosts. If they are all down the call fails, and callers use their fallback. */
export function chatRoutingConfig(provider: ChatProvider): Record<string, unknown> {
  return provider.hosts ? { provider: { order: provider.hosts, allow_fallbacks: false } } : {};
}

export function chatHeaders(provider: ChatProvider): Record<string, string> {
  return {
    'Content-Type': 'application/json',
    Authorization: `Bearer ${provider.apiKey}`,
    ...provider.extraHeaders
  };
}
