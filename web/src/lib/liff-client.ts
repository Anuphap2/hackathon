'use client';

import type {
  MissionTagPayload,
  SimulatorChatMessage,
  VarkMode,
} from '@sparkstep/shared';

export interface LiffInitResult {
  userHash: string;
  displayName: string;
  error?: string;
  redirecting?: boolean;
}

export interface SendLiffResult {
  ok: boolean;
  mode: 'liff' | 'liff_external' | 'simulator';
  error?: string;
}

export interface SimUpdateDetail {
  openDrawer?: boolean;
  varkMode?: VarkMode;
  toast?: string;
}

const USER_HASH_KEY = 'sparkstep_user_hash';
const DISPLAY_NAME_KEY = 'sparkstep_display_name';
const ACTIVE_MISSION_KEY = 'sparkstep_active_mission';
const SIM_MESSAGES_KEY = 'sparkstep_sim_messages';
const LIFF_ID_TOKEN_KEY = 'sparkstep_liff_id_token';
const LIFF_ACCESS_TOKEN_KEY = 'sparkstep_liff_access_token';
const SIM_EVENT_NAME = 'sparkstep:sim-update';

let liffInitialized = false;

function isBrowser(): boolean {
  return typeof window !== 'undefined';
}

export function isLiffConfigured(): boolean {
  return Boolean(process.env.NEXT_PUBLIC_LIFF_ID?.trim());
}

/**
 * LINE sign-in is only used inside LINE's LIFF browser. Every other browser, including the
 * one LINE opens for ordinary chat links, runs the app as a plain web app with a local id.
 * Same user agent test as the LIFF SDK, kept here so it can run before the SDK loads.
 */
export function isLineApp(): boolean {
  return (
    isLiffConfigured() &&
    isBrowser() &&
    /Line\/\d+\.\d+\.\d+ LIFF/.test(window.navigator.userAgent)
  );
}

/** Cards go to the real chat inside LINE, or to the simulator when no LIFF app is set up. */
export function canSendToLine(): boolean {
  return !isLiffConfigured() || isLineApp();
}

/**
 * A liff.line.me link opened outside LINE lands on "/" with the page it meant in `liff.state`.
 * The SDK normally follows it; the web app has to do it itself.
 */
export function getLiffStatePath(): string | null {
  if (!isBrowser()) return null;
  const state = new URLSearchParams(window.location.search).get('liff.state');
  return state && /^\/(mission|roadmap|portfolio|play|proof|onboarding)(?=[/?#]|$)/.test(state)
    ? state
    : null;
}

function generateDemoUserHash(): string {
  const bytes = new Uint8Array(6);
  if (isBrowser() && window.crypto?.getRandomValues) {
    window.crypto.getRandomValues(bytes);
  } else {
    for (let i = 0; i < bytes.length; i += 1) {
      bytes[i] = Math.floor(Math.random() * 256);
    }
  }
  const hex = Array.from(bytes, (b) => b.toString(16).padStart(2, '0')).join('');
  return `u_demo_${hex}`;
}

async function sha256Prefix(raw: string): Promise<string> {
  if (isBrowser() && window.crypto?.subtle) {
    const encoded = new TextEncoder().encode(raw);
    const digest = await window.crypto.subtle.digest('SHA-256', encoded);
    const hex = Array.from(new Uint8Array(digest), (b) =>
      b.toString(16).padStart(2, '0')
    ).join('');
    return `u_line_${hex.slice(0, 16)}`;
  }
  return `u_line_${raw.slice(0, 16)}`;
}

export function getStoredLiffIdToken(): string | null {
  if (!isLineApp()) return null;
  return window.sessionStorage.getItem(LIFF_ID_TOKEN_KEY);
}

export function getStoredUserHash(): string {
  if (!isBrowser()) return 'u_demo_ssr';
  const existing = window.localStorage.getItem(USER_HASH_KEY);
  if (isLineApp()) return existing?.trim() ?? '';
  // Ids from an earlier LINE sign-in need a LINE token, so the web app starts its own.
  if (existing?.startsWith('u_demo_')) return existing;
  const created = generateDemoUserHash();
  window.localStorage.setItem(USER_HASH_KEY, created);
  return created;
}

export function getStoredDisplayName(): string {
  if (!isBrowser()) return 'ผู้เรียน 1st-ep';
  return window.localStorage.getItem(DISPLAY_NAME_KEY) || 'ผู้เรียน 1st-ep';
}

export function setStoredDisplayName(name: string): void {
  if (!isBrowser()) return;
  window.localStorage.setItem(DISPLAY_NAME_KEY, name);
}

export function emitSimUpdate(detail: SimUpdateDetail = {}): void {
  if (!isBrowser()) return;
  window.dispatchEvent(new CustomEvent<SimUpdateDetail>(SIM_EVENT_NAME, { detail }));
}

export function subscribeSimUpdates(
  handler: (detail: SimUpdateDetail) => void
): () => void {
  if (!isBrowser()) return () => {};
  const listener = (event: Event) => {
    const custom = event as CustomEvent<SimUpdateDetail>;
    handler(custom.detail || {});
  };
  window.addEventListener(SIM_EVENT_NAME, listener);
  return () => window.removeEventListener(SIM_EVENT_NAME, listener);
}

export function getSimulatorMessages(): SimulatorChatMessage[] {
  if (!isBrowser()) return [];
  try {
    const raw = window.localStorage.getItem(SIM_MESSAGES_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? (parsed as SimulatorChatMessage[]) : [];
  } catch {
    return [];
  }
}

export function appendSimulatorMessages(
  incoming: SimulatorChatMessage[],
  options?: { openDrawer?: boolean; toast?: string }
): SimulatorChatMessage[] {
  if (!isBrowser()) return [];
  const current = getSimulatorMessages();
  const next = [...current, ...incoming].slice(-50);
  window.localStorage.setItem(SIM_MESSAGES_KEY, JSON.stringify(next));
  emitSimUpdate({
    openDrawer: options?.openDrawer,
    toast: options?.toast,
  });
  return next;
}

export function clearSimulatorMessages(): void {
  if (!isBrowser()) return;
  window.localStorage.removeItem(SIM_MESSAGES_KEY);
  emitSimUpdate();
}

export async function initLiff(): Promise<LiffInitResult> {
  if (!isBrowser()) {
    return {
      userHash: isLiffConfigured() ? '' : 'u_demo_ssr',
      displayName: 'ผู้เรียน 1st-ep',
    };
  }

  const liffId = process.env.NEXT_PUBLIC_LIFF_ID?.trim();
  if (liffId && isLineApp()) {
    try {
      const liffModule = await import('@line/liff');
      const liff = liffModule.default;
      if (!liffInitialized) {
        await liff.init({ liffId });
        liffInitialized = true;
      }

      if (!liff.isLoggedIn()) {
        liff.login({ redirectUri: window.location.href });
        return {
          userHash: '',
          displayName: '',
          redirecting: true,
        };
      }

      const profile = await liff.getProfile();
      const userHash = await sha256Prefix(profile.userId);
      const displayName = profile.displayName || 'ผู้เรียน LINE';
      window.localStorage.setItem(USER_HASH_KEY, userHash);
      window.localStorage.setItem(DISPLAY_NAME_KEY, displayName);

      const idToken = typeof liff.getIDToken === 'function' ? liff.getIDToken() : null;
      const decoded = typeof liff.getDecodedIDToken === 'function' ? liff.getDecodedIDToken() : null;
      const isIdTokenValid =
        Boolean(idToken) && (!decoded?.exp || decoded.exp * 1000 > Date.now() + 30_000);
      if (idToken && isIdTokenValid) {
        window.sessionStorage.setItem(LIFF_ID_TOKEN_KEY, idToken);
      } else {
        window.sessionStorage.removeItem(LIFF_ID_TOKEN_KEY);
      }

      const accessToken = typeof liff.getAccessToken === 'function' ? liff.getAccessToken() : null;
      if (accessToken) {
        window.sessionStorage.setItem(LIFF_ACCESS_TOKEN_KEY, accessToken);
      } else {
        window.sessionStorage.removeItem(LIFF_ACCESS_TOKEN_KEY);
      }

      return {
        userHash,
        displayName,
      };
    } catch (err) {
      console.error('LIFF init failed', err);
      return {
        userHash: '',
        displayName: '',
        error: 'ลองปิดแล้วเปิดใหม่จากแอป LINE',
      };
    }
  }

  // Left over from an earlier LINE sign-in: sending them would override the local id.
  window.sessionStorage.removeItem(LIFF_ID_TOKEN_KEY);
  window.sessionStorage.removeItem(LIFF_ACCESS_TOKEN_KEY);
  return {
    userHash: getStoredUserHash(),
    displayName: getStoredDisplayName(),
  };
}

function normalizeToSimMessage(raw: unknown, index: number): SimulatorChatMessage {
  const now = new Date().toISOString();
  const id = `sim_${Date.now()}_${index}_${Math.random().toString(36).slice(2, 7)}`;

  if (typeof raw === 'string') {
    return {
      id,
      sender: 'bot',
      type: 'text',
      text: raw,
      timestamp: now,
    };
  }

  if (raw && typeof raw === 'object') {
    const obj = raw as Record<string, unknown>;
    if (obj.type === 'text' && typeof obj.text === 'string') {
      return {
        id,
        sender: 'bot',
        type: 'text',
        text: obj.text,
        timestamp: now,
      };
    }

    if (obj.type === 'flex' || obj.type === 'bubble' || obj.contents) {
      return {
        id,
        sender: 'bot',
        type: 'flex',
        text: typeof obj.altText === 'string' ? obj.altText : 'บันทึกการเรียนรู้',
        flexMessage: obj,
        timestamp: now,
      };
    }

    return {
      id,
      sender: 'bot',
      type: 'flex',
      text: 'การ์ดบันทึกการเรียนรู้',
      flexMessage: obj,
      timestamp: now,
    };
  }

  return {
    id,
    sender: 'bot',
    type: 'text',
    text: String(raw),
    timestamp: now,
  };
}

export async function sendLiffMessages(
  messages: unknown[]
): Promise<SendLiffResult> {
  if (!canSendToLine()) {
    return {
      ok: false,
      mode: 'liff_external',
      error: 'ส่งเข้าแชทได้เฉพาะตอนเปิดจากแอป LINE',
    };
  }

  if (isLineApp()) {
    try {
      const liffModule = await import('@line/liff');
      const liff = liffModule.default;
      const liffId = process.env.NEXT_PUBLIC_LIFF_ID?.trim() || '';
      if (!liffInitialized && liffId) {
        await liff.init({ liffId });
        liffInitialized = true;
      }

      if (liff.isInClient()) {
        await liff.sendMessages(
          messages as Parameters<typeof liff.sendMessages>[0]
        );
        return { ok: true, mode: 'liff' };
      }

      return {
        ok: false,
        mode: 'liff_external',
        error: 'ส่งเข้าแชทได้เฉพาะตอนเปิดจากแอป LINE',
      };
    } catch (err) {
      console.error('LIFF sendMessages failed', err);
      return {
        ok: false,
        mode: 'liff',
        error: 'ยังส่งเข้า LINE ไม่ได้ ลองอีกครั้งนะ',
      };
    }
  }

  const simMessages = messages.map((msg, idx) => normalizeToSimMessage(msg, idx));
  appendSimulatorMessages(simMessages, {
    openDrawer: true,
    toast: 'ส่งการ์ดเข้าแชทจำลองแล้ว',
  });

  return { ok: true, mode: 'simulator' };
}

export function closeLiffWindow(): void {
  if (!canSendToLine()) return;

  if (isLineApp()) {
    import('@line/liff')
      .then(({ default: liff }) => {
        if (liff.isInClient()) {
          liff.closeWindow();
        }
      })
      .catch(() => {
        // Ignore outside LINE client
      });
    return;
  }

  appendSimulatorMessages(
    [
      {
        id: `sys_${Date.now()}`,
        sender: 'system',
        type: 'text',
        text: 'กลับมาที่แชทแล้ว การ์ดที่ส่งอยู่ด้านบน',
        timestamp: new Date().toISOString(),
      },
    ],
    { openDrawer: true, toast: 'กลับมาที่แชทจำลองแล้ว' }
  );
}

export function saveActiveMission(mission: MissionTagPayload): void {
  if (!isBrowser()) return;
  window.sessionStorage.setItem(ACTIVE_MISSION_KEY, JSON.stringify(mission));
}

export function loadActiveMission(): MissionTagPayload | null {
  if (!isBrowser()) return null;
  try {
    const raw = window.sessionStorage.getItem(ACTIVE_MISSION_KEY);
    if (!raw) return null;
    return JSON.parse(raw) as MissionTagPayload;
  } catch {
    return null;
  }
}

export function clearActiveMission(): void {
  if (!isBrowser()) return;
  window.sessionStorage.removeItem(ACTIVE_MISSION_KEY);
}

export function clearAllLocalData(): string {
  if (!isBrowser()) return isLiffConfigured() ? '' : 'u_demo_ssr';
  // Everything about the learner goes; the LINE sign-in and device settings stay.
  const keep = [LIFF_ID_TOKEN_KEY, LIFF_ACCESS_TOKEN_KEY, 'sparkstep_sfx_enabled'];
  for (const store of [window.localStorage, window.sessionStorage]) {
    for (const key of Object.keys(store)) {
      if (/^(sparkstep|lesson)_/.test(key) && !keep.includes(key)) store.removeItem(key);
    }
  }
  if (isLineApp()) {
    emitSimUpdate();
    return '';
  }
  const freshHash = generateDemoUserHash();
  window.localStorage.setItem(USER_HASH_KEY, freshHash);
  emitSimUpdate();
  return freshHash;
}
