export interface WorkerEnv {
  DB?: D1Database;
  GEMINI_API_KEY?: string;
  GEMINI_MODEL?: string;
  GEMINI_SEARCH_MODEL?: string;
  GROQ_API_KEY?: string;
  GROQ_MODEL?: string;
  /** Text generation via OpenRouter (OpenAI-compatible). When set, it replaces the Groq slot. */
  OPENROUTER_API_KEY?: string;
  OPENROUTER_MODEL?: string;
  /** Comma-separated provider slugs, e.g. "deepinfra/fp8". Empty lets OpenRouter choose. */
  OPENROUTER_PROVIDER?: string;
  OPENROUTER_SITE_URL?: string;
  OPENROUTER_ALLOW_PAID?: string;
  OPENROUTER_TIMEOUT_MS?: string;
  LINE_CHANNEL_ACCESS_TOKEN?: string;
  LINE_CHANNEL_ID?: string;
  LINE_CHANNEL_SECRET?: string;
  LIFF_ID?: string;
  NEXT_PUBLIC_LIFF_ID?: string;
  APP_BASE_URL?: string;
  NEXT_PUBLIC_APP_URL?: string;
  VERCEL_PROJECT_PRODUCTION_URL?: string;
  VERCEL_URL?: string;
  ALLOWED_ORIGINS?: string;
  ALLOW_WEBHOOK_SIMULATOR?: string;
  ADMIN_PURGE_SECRET?: string;
  LOCAL_DB_PATH?: string;
  SUPABASE_URL?: string;
  /** Server-only key. Never expose it through a NEXT_PUBLIC_ variable. */
  SUPABASE_SECRET_KEY?: string;
}

const FALLBACK_PUBLIC_ASSET_BASE =
  'https://raw.githubusercontent.com/Anuphap2/hackathon/main/web/public';

export function getPublicAssetUrl(
  assetPath: string,
  env?: WorkerEnv,
  requestUrl?: string
): string {
  const normalizedPath = assetPath.startsWith('/') ? assetPath : `/${assetPath}`;
  const explicitBase =
    getEnvValue(env, 'APP_BASE_URL') || getEnvValue(env, 'NEXT_PUBLIC_APP_URL');
  if (explicitBase && /^https:\/\//i.test(explicitBase)) {
    return `${explicitBase.replace(/\/+$/, '')}${normalizedPath}`;
  }

  const vercelHost =
    getEnvValue(env, 'VERCEL_PROJECT_PRODUCTION_URL') || getEnvValue(env, 'VERCEL_URL');
  if (vercelHost) {
    const cleanHost = vercelHost.replace(/^https?:\/\//i, '').replace(/\/+$/, '');
    return `https://${cleanHost}${normalizedPath}`;
  }

  if (requestUrl && /^https:\/\//i.test(requestUrl)) {
    try {
      const origin = new URL(requestUrl).origin;
      return `${origin}${normalizedPath}`;
    } catch {
      // Fall through to raw GitHub fallback
    }
  }

  return `${FALLBACK_PUBLIC_ASSET_BASE}${normalizedPath}`;
}

export function getLiffBaseUrl(env?: WorkerEnv): string | undefined {
  const liffId = getEnvValue(env, 'LIFF_ID') || getEnvValue(env, 'NEXT_PUBLIC_LIFF_ID');
  if (!liffId) return undefined;
  return `https://liff.line.me/${encodeURIComponent(liffId)}`;
}

export function hasLineMessagingCreds(env: WorkerEnv | undefined): boolean {
  return Boolean(
    getEnvValue(env, 'LINE_CHANNEL_ACCESS_TOKEN') ||
      (getEnvValue(env, 'LINE_CHANNEL_ID') && getEnvValue(env, 'LINE_CHANNEL_SECRET'))
  );
}

export function getEnvValue(
  env: WorkerEnv | undefined,
  key: keyof Omit<WorkerEnv, 'DB'>
): string | undefined {
  const fromBinding = env?.[key];
  if (typeof fromBinding === 'string' && fromBinding.trim().length > 0) {
    return fromBinding.trim();
  }
  if (typeof process !== 'undefined' && process.env) {
    const fromProcess = process.env[key];
    if (typeof fromProcess === 'string' && fromProcess.trim().length > 0) {
      return fromProcess.trim();
    }
  }
  return undefined;
}
