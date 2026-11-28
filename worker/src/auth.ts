import type { Context } from 'hono';
import type { WorkerEnv } from './env.js';
import { getEnvValue } from './env.js';
import { normalizeWebhookUserHash } from './webhook.js';

interface CachedIdToken {
  userHash: string;
  expiresAt: number;
}

const VERIFIED_ID_TOKEN_CACHE = new Map<string, CachedIdToken>();
const VERIFIED_ACCESS_TOKEN_CACHE = new Map<string, CachedIdToken>();

export function clearIdTokenCache(): void {
  VERIFIED_ID_TOKEN_CACHE.clear();
  VERIFIED_ACCESS_TOKEN_CACHE.clear();
}

function getCandidateClientIds(env: WorkerEnv | undefined): string[] {
  const liffId = getEnvValue(env, 'LIFF_ID') || getEnvValue(env, 'NEXT_PUBLIC_LIFF_ID');
  const liffChannelId = liffId?.includes('-') ? liffId.split('-')[0]?.trim() : undefined;
  const messagingChannelId = getEnvValue(env, 'LINE_CHANNEL_ID');
  return Array.from(
    new Set([liffChannelId, messagingChannelId].filter((v): v is string => Boolean(v)))
  );
}

export async function verifyLiffAccessToken(
  accessToken: string,
  env: WorkerEnv | undefined,
  fetchImpl: typeof fetch = fetch
): Promise<{ ok: true; userHash: string } | { ok: false; error: string }> {
  const token = accessToken.trim();
  if (!token) {
    return { ok: false, error: 'Missing LIFF access token' };
  }

  const cached = VERIFIED_ACCESS_TOKEN_CACHE.get(token);
  if (cached && Date.now() < cached.expiresAt) {
    return { ok: true, userHash: cached.userHash };
  }

  const candidateClientIds = getCandidateClientIds(env);
  if (candidateClientIds.length === 0) {
    return { ok: false, error: 'LINE_CHANNEL_ID or LIFF_ID is not configured for token verification' };
  }

  try {
    const verifyRes = await fetchImpl(
      `https://api.line.me/oauth2/v2.1/verify?access_token=${encodeURIComponent(token)}`,
      { method: 'GET' }
    );
    if (!verifyRes.ok) {
      return { ok: false, error: `LINE access token verification failed (${verifyRes.status})` };
    }

    const verifyData = (await verifyRes.json()) as { client_id?: string; expires_in?: number };
    if (
      !verifyData.client_id ||
      !candidateClientIds.includes(verifyData.client_id) ||
      (typeof verifyData.expires_in === 'number' && verifyData.expires_in <= 0)
    ) {
      return { ok: false, error: 'LINE access token client_id mismatch or expired' };
    }

    const profileRes = await fetchImpl('https://api.line.me/v2/profile', {
      method: 'GET',
      headers: { Authorization: `Bearer ${token}` }
    });
    if (!profileRes.ok) {
      return { ok: false, error: `LINE profile lookup failed (${profileRes.status})` };
    }

    const profileData = (await profileRes.json()) as { userId?: string };
    if (!profileData.userId) {
      return { ok: false, error: 'Missing userId in LINE profile response' };
    }

    const userHash = await normalizeWebhookUserHash(profileData.userId);
    const ttlMs =
      typeof verifyData.expires_in === 'number'
        ? Math.min(verifyData.expires_in * 1000, 10 * 60 * 1000)
        : 5 * 60 * 1000;
    VERIFIED_ACCESS_TOKEN_CACHE.set(token, { userHash, expiresAt: Date.now() + ttlMs });
    return { ok: true, userHash };
  } catch (err) {
    return {
      ok: false,
      error: err instanceof Error ? err.message : 'Access token verification error'
    };
  }
}

export async function verifyLiffIdToken(
  idToken: string,
  env: WorkerEnv | undefined,
  fetchImpl: typeof fetch = fetch
): Promise<{ ok: true; userHash: string } | { ok: false; error: string }> {
  const token = idToken.trim();
  if (!token) {
    return { ok: false, error: 'Missing LIFF ID token' };
  }

  const cached = VERIFIED_ID_TOKEN_CACHE.get(token);
  if (cached && Date.now() < cached.expiresAt) {
    return { ok: true, userHash: cached.userHash };
  }

  const candidateClientIds = getCandidateClientIds(env);

  if (candidateClientIds.length === 0) {
    return { ok: false, error: 'LINE_CHANNEL_ID or LIFF_ID is not configured for token verification' };
  }

  try {
    let lastStatus = 400;
    let lastDetail = '';

    for (const clientId of candidateClientIds) {
      const body = new URLSearchParams({
        id_token: token,
        client_id: clientId
      }).toString();

      const res = await fetchImpl('https://api.line.me/oauth2/v2.1/verify', {
        method: 'POST',
        headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
        body
      });

      if (!res.ok) {
        lastStatus = res.status;
        lastDetail = await res.text().catch(() => '');
        continue;
      }

      const data = (await res.json()) as { sub?: string; exp?: number };
      if (!data.sub || typeof data.sub !== 'string') {
        return { ok: false, error: 'Missing sub in LINE ID token response' };
      }

      const userHash = await normalizeWebhookUserHash(data.sub);
      const expMs =
        typeof data.exp === 'number' ? data.exp * 1000 : Date.now() + 5 * 60 * 1000;
      VERIFIED_ID_TOKEN_CACHE.set(token, {
        userHash,
        expiresAt: Math.min(expMs, Date.now() + 10 * 60 * 1000)
      });

      return { ok: true, userHash };
    }

    console.error('[sparkstep-auth] LINE ID token verify failed:', lastStatus, lastDetail);
    return {
      ok: false,
      error: `LINE ID token verification failed (${lastStatus})${lastDetail ? `: ${lastDetail}` : ''}`
    };
  } catch (err) {
    return {
      ok: false,
      error: err instanceof Error ? err.message : 'Token verification error'
    };
  }
}

export type AuthResolution =
  | { ok: true; userHash: string; authenticated: boolean }
  | { ok: false; status: 400 | 401; error: string };

/**
 * Resolves the effective userHash for user-scoped API routes.
 * - If Authorization: Bearer <idToken> is present, verifies it with LINE OAuth and ignores client userHash.
 * - If no Bearer token is present, requires demo/simulator context when LINE_CHANNEL_ID is configured,
 *   preventing unauthenticated read/delete of real LINE user accounts (u_line_*).
 */
export async function resolveAuthenticatedUserHash(
  c: Context<{ Bindings: WorkerEnv }>,
  requestedUserHash: string | undefined,
  env: WorkerEnv | undefined,
  fetchImpl: typeof fetch = fetch
): Promise<AuthResolution> {
  const authHeader = c.req.header('authorization') || c.req.header('Authorization');
  const accessHeader = c.req.header('x-line-access-token');

  if (authHeader && authHeader.toLowerCase().startsWith('bearer ')) {
    const token = authHeader.slice(7).trim();
    const verified = await verifyLiffIdToken(token, env, fetchImpl);
    if (verified.ok) {
      return { ok: true, userHash: verified.userHash, authenticated: true };
    }
    if (accessHeader) {
      const accessVerified = await verifyLiffAccessToken(accessHeader, env, fetchImpl);
      if (accessVerified.ok) {
        return { ok: true, userHash: accessVerified.userHash, authenticated: true };
      }
    }
    return { ok: false, status: 401, error: verified.error };
  }

  if (accessHeader) {
    const accessVerified = await verifyLiffAccessToken(accessHeader, env, fetchImpl);
    if (!accessVerified.ok) {
      return { ok: false, status: 401, error: accessVerified.error };
    }
    return { ok: true, userHash: accessVerified.userHash, authenticated: true };
  }

  const trimmed = requestedUserHash?.trim() || '';
  if (!trimmed) {
    return { ok: false, status: 400, error: 'userHash is required' };
  }

  const channelId = getEnvValue(env, 'LINE_CHANNEL_ID');
  const isDemoUser = trimmed.startsWith('u_demo_');

  if (channelId && !isDemoUser) {
    return {
      ok: false,
      status: 401,
      error: 'Authorization Bearer LIFF ID token is required for LINE user accounts'
    };
  }

  return { ok: true, userHash: trimmed, authenticated: false };
}
