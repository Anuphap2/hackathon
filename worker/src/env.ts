export interface WorkerEnv {
  DB?: D1Database;
  GEMINI_API_KEY?: string;
  GEMINI_MODEL?: string;
  GEMINI_SEARCH_MODEL?: string;
  GROQ_API_KEY?: string;
  GROQ_MODEL?: string;
  LINE_CHANNEL_ACCESS_TOKEN?: string;
  LINE_CHANNEL_ID?: string;
  LINE_CHANNEL_SECRET?: string;
  LIFF_ID?: string;
  NEXT_PUBLIC_LIFF_ID?: string;
  LOCAL_DB_PATH?: string;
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
