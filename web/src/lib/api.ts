import type {
  EpisodeFormat,
  MissionTagPayload,
  ProofArtifact,
  SimulatorChatMessage,
  TemplateType,
  UserProfile,
  VarkMode,
} from '@sparkstep/shared';

export type {
  AnimationStep,
  AudioScript,
  AudioSegment,
  DiagramEdge,
  DiagramNode,
  EpisodeFormat,
  ExperienceBeat,
  ExperienceBeatPhase,
  GameChallenge,
  LearningRoadmap,
  MatchPair,
  MissionTagPayload,
  MissionTags,
  MissionTopic,
  NextCuriosityBlock,
  NextCuriosityPath,
  PlayRoute,
  ProofArtifact,
  ReadSheet,
  RoadmapResponse,
  RoadmapStep,
  SimulatorChatMessage,
  SimulatorQuickReply,
  TemplateType,
  UserProfile,
  VarkMode,
  VerifiedSource,
  VisualDiagram,
  VisualPreset,
} from '@sparkstep/shared';

export {
  EPISODE_FORMAT_META,
  PRESET_TOPICS,
  TEMPLATE_TO_ROUTE,
  renderTagTemplate,
} from '@sparkstep/shared';

export function formatMissionSourceLabel(
  source: MissionTagPayload['source']
): string {
  switch (source) {
    case 'crew_grounded':
      return 'สรุปจากแหล่งอ้างอิงจริง';
    case 'groq':
    case 'gemini':
      return 'สรุปย่อยเข้าใจง่าย';
    case 'fallback_cache':
    default:
      return 'บทเรียนพร้อมเรียน';
  }
}

export interface HealthResponse {
  ok: boolean;
  service?: string;
  mode?: string;
  pushCalls?: number;
  geminiConfigured?: boolean;
  lineConfigured?: boolean;
  timestamp?: string;
}

export interface OnboardingPayload {
  userHash: string;
  displayName?: string;
  varkMode: VarkMode;
  consentCore: boolean;
  consentAi: boolean;
  consentAnalytics: boolean;
  dailyMinutes?: number;
}

export interface GenerateMissionPayload {
  userHash: string;
  topicId?: string;
  customTopic?: string;
  varkMode?: VarkMode;
  preferredTemplate?: TemplateType;
  preferredFormat?: EpisodeFormat;
}

export interface SubmitProofPayload {
  userHash: string;
  missionId: string;
  topicTitle: string;
  templateType: TemplateType;
  varkMode: VarkMode;
  summaryText: string;
}

export interface PortfolioResponse {
  artifacts: ProofArtifact[];
  stats: {
    totalProofs: number;
    totalArtifacts: number;
    streakCount: number;
    varkMode: VarkMode;
    byTemplate?: Record<TemplateType, number>;
  };
}

export interface WebhookSimEventPayload {
  userHash: string;
  action?: string;
  text?: string;
  postbackData?: string;
}

export interface WebhookSimResponse {
  ok: boolean;
  mode?: 'simulator' | 'line_live';
  pushCalls: number;
  replyCount?: number;
  replies: SimulatorChatMessage[];
  updatedVarkMode?: VarkMode;
  deletedUser?: boolean;
  deleted?: boolean;
}

export class ApiError extends Error {
  status: number;
  payload?: unknown;

  constructor(message: string, status: number, payload?: unknown) {
    super(message);
    this.name = 'ApiError';
    this.status = status;
    this.payload = payload;
  }
}

async function requestJson<T>(url: string, init?: RequestInit): Promise<T> {
  let authHeaders: Record<string, string> = {};
  if (typeof window !== 'undefined') {
    const idToken = window.sessionStorage.getItem('sparkstep_liff_id_token');
    const accessToken = window.sessionStorage.getItem('sparkstep_liff_access_token');
    if (idToken) {
      authHeaders.Authorization = `Bearer ${idToken}`;
    }
    if (accessToken) {
      authHeaders['x-line-access-token'] = accessToken;
    }
  }

  const res = await fetch(url, {
    ...init,
    headers: {
      'Content-Type': 'application/json',
      ...authHeaders,
      ...(init?.headers || {}),
    },
    cache: 'no-store',
  });

  if (res.status === 401 && typeof window !== 'undefined') {
    if (authHeaders.Authorization) {
      window.sessionStorage.removeItem('sparkstep_liff_id_token');
    }
    if (authHeaders['x-line-access-token']) {
      window.sessionStorage.removeItem('sparkstep_liff_access_token');
    }
  }

  const text = await res.text();
  let data: unknown = undefined;
  try {
    data = text ? JSON.parse(text) : {};
  } catch {
    data = { message: text };
  }

  if (!res.ok) {
    const errObj =
      data && typeof data === 'object' ? (data as Record<string, unknown>) : null;
    const msg =
      typeof errObj?.error === 'string' && errObj.error
        ? errObj.error
        : typeof errObj?.message === 'string' && errObj.message
          ? errObj.message
          : `Request failed (${res.status})`;
    throw new ApiError(msg, res.status, data);
  }

  return data as T;
}

export async function getHealth(): Promise<HealthResponse> {
  return requestJson<HealthResponse>('/api/health');
}

export async function getUser(userHash: string): Promise<UserProfile | null> {
  const res = await fetch(
    `/api/user?userHash=${encodeURIComponent(userHash)}`,
    { cache: 'no-store' }
  );

  if (res.status === 404) {
    return null;
  }

  const data = (await res.json()) as { ok?: boolean; user?: UserProfile | null } & Partial<UserProfile>;
  if (!res.ok) {
    throw new ApiError('ไม่สามารถโหลดข้อมูลผู้ใช้ได้', res.status, data);
  }

  if ('user' in data) {
    return data.user ?? null;
  }
  return data.userHash ? (data as UserProfile) : null;
}

export async function submitOnboarding(
  payload: OnboardingPayload
): Promise<UserProfile> {
  const data = await requestJson<{ user?: UserProfile } & Partial<UserProfile>>(
    '/api/onboarding',
    {
      method: 'POST',
      body: JSON.stringify(payload),
    }
  );
  return data.user ?? (data as UserProfile);
}

export async function updateVark(
  userHash: string,
  varkMode: VarkMode
): Promise<UserProfile> {
  const data = await requestJson<{ user?: UserProfile } & Partial<UserProfile>>(
    '/api/vark',
    {
      method: 'POST',
      body: JSON.stringify({ userHash, varkMode }),
    }
  );
  return data.user ?? (data as UserProfile);
}

export async function generateMission(
  payload: GenerateMissionPayload
): Promise<MissionTagPayload> {
  const data = await requestJson<
    { mission?: MissionTagPayload } & Partial<MissionTagPayload>
  >('/api/mission/generate', {
    method: 'POST',
    body: JSON.stringify(payload),
  });
  return data.mission ?? (data as MissionTagPayload);
}

export async function getActiveMission(
  userHash: string
): Promise<MissionTagPayload | null> {
  if (!userHash) return null;
  try {
    const data = await requestJson<{
      ok?: boolean;
      mission?: MissionTagPayload | null;
    }>(`/api/mission/active?userHash=${encodeURIComponent(userHash)}`);
    return data.mission ?? null;
  } catch {
    return null;
  }
}

export async function submitProof(
  payload: SubmitProofPayload
): Promise<ProofArtifact> {
  const data = await requestJson<
    { artifact?: ProofArtifact } & Partial<ProofArtifact>
  >('/api/proof/submit', {
    method: 'POST',
    body: JSON.stringify(payload),
  });
  return data.artifact ?? (data as ProofArtifact);
}

export async function getPortfolio(userHash: string): Promise<PortfolioResponse> {
  const data = await requestJson<{
    artifacts?: ProofArtifact[];
    items?: ProofArtifact[];
    user?: UserProfile | null;
    stats?: {
      totalArtifacts?: number;
      totalProofs?: number;
      streakCount?: number;
      varkMode?: VarkMode | null;
      byTemplate?: Record<TemplateType, number>;
    };
  }>(`/api/portfolio?userHash=${encodeURIComponent(userHash)}`);

  const artifacts = data.artifacts ?? data.items ?? [];
  const total =
    data.stats?.totalArtifacts ?? data.stats?.totalProofs ?? artifacts.length;
  return {
    artifacts,
    stats: {
      totalProofs: total,
      totalArtifacts: total,
      streakCount: data.stats?.streakCount ?? data.user?.streakCount ?? artifacts.length,
      varkMode: data.stats?.varkMode ?? data.user?.varkMode ?? 'V',
      byTemplate: data.stats?.byTemplate,
    },
  };
}

export async function deleteUser(
  userHash: string
): Promise<{ ok: boolean; deleted: boolean }> {
  return requestJson<{ ok: boolean; deleted: boolean }>(
    `/api/user?userHash=${encodeURIComponent(userHash)}`,
    {
      method: 'DELETE',
    }
  );
}

export async function sendWebhookSim(
  eventPayload: WebhookSimEventPayload
): Promise<WebhookSimResponse> {
  const { userHash, action, text, postbackData } = eventPayload;

  const event = postbackData || action
    ? {
        type: 'postback',
        replyToken: `sim_reply_${Date.now()}`,
        source: { type: 'user', userId: userHash },
        postback: {
          data: postbackData || `action=${action}`,
        },
      }
    : {
        type: 'message',
        replyToken: `sim_reply_${Date.now()}`,
        source: { type: 'user', userId: userHash },
        message: {
          type: 'text',
          id: `msg_${Date.now()}`,
          text: text || 'สวัสดี',
        },
      };

  return requestJson<WebhookSimResponse>('/api/webhook', {
    method: 'POST',
    headers: {
      'x-simulator': '1',
    },
    body: JSON.stringify({
      destination: 'simulator',
      userHash,
      events: [event],
    }),
  });
}

export async function fetchTtsAudioBlob(
  input: string | Array<{ text: string; speaker?: string }>
): Promise<Blob | null> {
  const payload =
    typeof input === 'string'
      ? input.trim()
        ? { text: input.trim().slice(0, 1800) }
        : null
      : input.length > 0
        ? { turns: input }
        : null;
  if (!payload) return null;
  try {
    const res = await fetch('/api/tts', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
      },
      body: JSON.stringify(payload),
    });
    if (!res.ok) {
      return null;
    }
    const contentType = res.headers.get('content-type') || '';
    if (!contentType.includes('audio')) {
      return null;
    }
    const blob = await res.blob();
    return blob.size > 0 ? blob : null;
  } catch {
    return null;
  }
}

export async function fetchRoadmap(params: {
  topicId?: string;
  topicTitle?: string;
  userHash?: string;
}): Promise<import('@sparkstep/shared').RoadmapResponse> {
  const qs = new URLSearchParams();
  if (params.topicId) qs.set('topicId', params.topicId);
  if (params.topicTitle) qs.set('topicTitle', params.topicTitle);
  if (params.userHash) qs.set('userHash', params.userHash);
  return requestJson(`/api/roadmap?${qs.toString()}`);
}

export async function generateRoadmap(params: {
  topicId?: string;
  topicTitle?: string;
  userHash?: string;
}): Promise<import('@sparkstep/shared').RoadmapResponse> {
  return requestJson('/api/roadmap/generate', {
    method: 'POST',
    body: JSON.stringify(params),
  });
}
