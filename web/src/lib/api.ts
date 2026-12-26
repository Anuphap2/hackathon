import type {
  EpisodeFormat,
  MissionTagPayload as SharedMissionTagPayload,
  ProofArtifact as SharedProofArtifact,
  SimulatorChatMessage,
  TemplateType,
  UserProfile,
  VarkMode,
} from '@sparkstep/shared';

export interface PreviousRoadmapStep {
  step: number;
  title: string;
  goal: string;
}

export interface RoadmapStepContext {
  topicId?: string;
  topicTitle?: string;
  step?: number;
  stepTitle?: string;
  stepGoal?: string;
}

export interface MissionTagPayload extends SharedMissionTagPayload {
  roadmapTopicId?: string;
  roadmapTopicTitle?: string;
  roadmapStep?: number;
  roadmapStepTitle?: string;
  roadmapStepGoal?: string;
}

export interface ProofArtifact extends SharedProofArtifact {
  topicId?: string;
  roadmapTopicId?: string;
  roadmapTopicTitle?: string;
  roadmapStep?: number;
}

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
  MissionTags,
  MissionTopic,
  NextCuriosityBlock,
  NextCuriosityPath,
  PlayRoute,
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
  extractBaseRoadmapTitle,
  renderTagTemplate,
} from '@sparkstep/shared';
import { extractBaseRoadmapTitle } from '@sparkstep/shared';

/** Saved summaries keep markers such as [REDACTED_PHONE]; learners see dots instead. */
export function displaySummary(text: string): string {
  return text.replace(/\[REDACTED_[A-Z_]+\]/g, '•••••');
}

export function formatMissionSourceLabel(
  source: MissionTagPayload['source']
): string {
  switch (source) {
    case 'crew_grounded':
      return 'สรุปจากแหล่งอ้างอิง';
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
  roadmapTopicId?: string;
  roadmapTopicTitle?: string;
  roadmapStep?: number;
  roadmapStepTitle?: string;
  roadmapStepGoal?: string;
  previousSteps?: PreviousRoadmapStep[];
  searchQuery?: string;
}

export interface SubmitProofPayload {
  userHash: string;
  missionId: string;
  topicTitle: string;
  templateType: TemplateType;
  varkMode: VarkMode;
  summaryText: string;
  topicId?: string;
  roadmapTopicId?: string;
  roadmapTopicTitle?: string;
  roadmapStep?: number;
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

function getLiffAuthHeaders(): Record<string, string> {
  const authHeaders: Record<string, string> = {};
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
  return authHeaders;
}

function clearExpiredLiffTokens(authHeaders: Record<string, string>): void {
  if (typeof window === 'undefined') return;
  if (authHeaders.Authorization) {
    window.sessionStorage.removeItem('sparkstep_liff_id_token');
  }
  if (authHeaders['x-line-access-token']) {
    window.sessionStorage.removeItem('sparkstep_liff_access_token');
  }
}

async function requestJson<T>(url: string, init?: RequestInit): Promise<T> {
  const authHeaders = getLiffAuthHeaders();

  const res = await fetch(url, {
    ...init,
    headers: {
      'Content-Type': 'application/json',
      ...authHeaders,
      ...(init?.headers || {}),
    },
    cache: 'no-store',
  });

  if (res.status === 401) {
    clearExpiredLiffTokens(authHeaders);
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
  const authHeaders = getLiffAuthHeaders();
  const res = await fetch(
    `/api/user?userHash=${encodeURIComponent(userHash)}`,
    {
      headers: authHeaders,
      cache: 'no-store',
    }
  );

  if (res.status === 401) {
    clearExpiredLiffTokens(authHeaders);
  }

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

const ACTIVE_ROADMAP_CONTEXT_KEY = 'sparkstep_active_roadmap_context';

export interface PlayQueryParams {
  topicId?: string;
  topicTitle?: string;
  step?: number;
}

/** Persist active roadmap step metadata in sessionStorage for cross-page handoffs. */
export function saveActiveRoadmapContext(ctx: RoadmapStepContext | null): void {
  if (typeof window === 'undefined') return;
  if (!ctx || (!ctx.topicId && !ctx.topicTitle && ctx.step === undefined)) {
    window.sessionStorage.removeItem(ACTIVE_ROADMAP_CONTEXT_KEY);
    return;
  }
  window.sessionStorage.setItem(ACTIVE_ROADMAP_CONTEXT_KEY, JSON.stringify(ctx));
}

/** Load active roadmap step metadata from sessionStorage. */
export function loadActiveRoadmapContext(): RoadmapStepContext | null {
  if (typeof window === 'undefined') return null;
  try {
    const raw = window.sessionStorage.getItem(ACTIVE_ROADMAP_CONTEXT_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as RoadmapStepContext;
    return parsed && typeof parsed === 'object' ? parsed : null;
  } catch {
    return null;
  }
}

/** Extract normalized roadmap step context from a mission object with optional fallback. */
export function extractMissionRoadmapContext(
  mission?: MissionTagPayload | null,
  fallback?: RoadmapStepContext | null
): RoadmapStepContext | null {
  const topicId =
    mission?.roadmapTopicId ||
    fallback?.topicId ||
    mission?.topicId ||
    undefined;
  const topicTitle =
    mission?.roadmapTopicTitle ||
    fallback?.topicTitle ||
    undefined;
  const step = mission?.roadmapStep ?? fallback?.step;
  const stepTitle = mission?.roadmapStepTitle || fallback?.stepTitle;
  const stepGoal = mission?.roadmapStepGoal || fallback?.stepGoal;

  if (!topicId && !topicTitle && step === undefined) {
    return null;
  }

  return {
    topicId,
    topicTitle,
    step,
    stepTitle,
    stepGoal,
  };
}

/** Attach roadmap step metadata onto a mission payload without mutating server-supplied fields. */
export function attachRoadmapContextToMission(
  mission: MissionTagPayload,
  ctx?: RoadmapStepContext | null
): MissionTagPayload {
  if (!ctx) return mission;
  return {
    ...mission,
    roadmapTopicId: mission.roadmapTopicId || ctx.topicId || mission.topicId,
    roadmapTopicTitle: mission.roadmapTopicTitle || ctx.topicTitle,
    roadmapStep: mission.roadmapStep ?? ctx.step,
    roadmapStepTitle: mission.roadmapStepTitle || ctx.stepTitle,
    roadmapStepGoal: mission.roadmapStepGoal || ctx.stepGoal,
  };
}

/** Parse topicId, topicTitle, and step query parameters from a URL search string. */
export function parsePlayQueryParams(search: string): PlayQueryParams {
  const qs = new URLSearchParams(search);
  const topicId = qs.get('topicId')?.trim() || undefined;
  const topicTitle = qs.get('topicTitle')?.trim() || undefined;
  const rawStep = qs.get('step');
  const parsedStep = rawStep ? Number(rawStep) : NaN;
  const step =
    Number.isInteger(parsedStep) && parsedStep >= 1 && parsedStep <= 4
      ? parsedStep
      : undefined;
  return { topicId, topicTitle, step };
}

/** Determine whether a cached sessionStorage mission matches the requested URL query params. */
export function shouldReuseLoadedMission(
  loaded: MissionTagPayload | null,
  query: PlayQueryParams
): boolean {
  if (!loaded) return false;
  if (
    query.topicId &&
    loaded.topicId !== query.topicId &&
    loaded.roadmapTopicId !== query.topicId
  ) {
    return false;
  }
  if (
    query.topicTitle &&
    loaded.roadmapTopicTitle !== query.topicTitle &&
    loaded.tags?.['[[TOPIC_TITLE]]'] !== query.topicTitle
  ) {
    return false;
  }
  if (query.step !== undefined && loaded.roadmapStep !== query.step) {
    return false;
  }
  return true;
}

/** Build a GenerateMissionPayload from play-page URL params when sessionStorage lacks a match. */
export function buildPlayFallbackGeneratePayload(args: {
  userHash: string;
  query: PlayQueryParams;
  defaultTopicId: string;
  preferredTemplate: TemplateType;
}): GenerateMissionPayload {
  const { userHash, query, defaultTopicId, preferredTemplate } = args;
  const cleanTitle = query.topicTitle
    ? query.step !== undefined
      ? extractBaseRoadmapTitle(query.topicTitle)
      : query.topicTitle
    : undefined;
  if (cleanTitle) {
    return {
      userHash,
      topicId: query.topicId,
      customTopic: cleanTitle,
      searchQuery: cleanTitle,
      roadmapTopicId: query.topicId,
      roadmapTopicTitle: cleanTitle,
      roadmapStep: query.step,
      preferredTemplate,
    };
  }
  if (query.topicId) {
    return {
      userHash,
      topicId: query.topicId,
      roadmapTopicId: query.topicId,
      roadmapStep: query.step,
      preferredTemplate,
    };
  }
  return {
    userHash,
    topicId: defaultTopicId,
    preferredTemplate,
  };
}

/** Build the /play/* URL preserving roadmap topicId, topicTitle, and step query params. */
export function buildPlayUrl(
  mission: MissionTagPayload,
  fallback?: RoadmapStepContext | null
): string {
  const ctx = extractMissionRoadmapContext(mission, fallback);
  const qs = new URLSearchParams();
  if (ctx?.topicId) qs.set('topicId', ctx.topicId);
  if (ctx?.topicTitle) {
    qs.set('topicTitle', extractBaseRoadmapTitle(ctx.topicTitle));
  }
  if (ctx?.step !== undefined) qs.set('step', String(ctx.step));
  const query = qs.toString();
  return query ? `${mission.route}?${query}` : mission.route;
}

/** Build the /proof link preserving roadmap step query params when present. */
export function buildProofUrl(
  mission?: MissionTagPayload | null,
  fallback?: RoadmapStepContext | null
): string {
  const ctx = extractMissionRoadmapContext(mission, fallback);
  const qs = new URLSearchParams();
  if (ctx?.topicId) qs.set('topicId', ctx.topicId);
  if (ctx?.topicTitle) {
    qs.set('topicTitle', extractBaseRoadmapTitle(ctx.topicTitle));
  }
  if (ctx?.step !== undefined) qs.set('step', String(ctx.step));
  const query = qs.toString();
  return query ? `/proof?${query}` : '/proof';
}

/** Build the /roadmap link preserving both topicId and clean parent topicTitle query params. */
export function buildRoadmapUrl(
  ctx?: RoadmapStepContext | null,
  fallbackTopicTitle?: string
): string {
  const qs = new URLSearchParams();
  if (ctx?.topicId) qs.set('topicId', ctx.topicId);
  const rawTitle = ctx?.topicTitle || fallbackTopicTitle;
  const title = rawTitle ? extractBaseRoadmapTitle(rawTitle) : undefined;
  if (title) qs.set('topicTitle', title);
  const query = qs.toString();
  return query ? `/roadmap?${query}` : '/roadmap';
}

/** Resolve or generate a play-page mission while preserving URL and roadmap context. */
export async function resolvePlayMission(args: {
  search: string;
  defaultTopicId: string;
  preferredTemplate: TemplateType;
  loadCachedMission: () => SharedMissionTagPayload | null;
  saveCachedMission: (mission: SharedMissionTagPayload) => void;
  resolveUserHash: () => Promise<string>;
  onStage?: (stage: 1 | 2) => void;
}): Promise<{ mission: MissionTagPayload; roadmapContext: RoadmapStepContext | null }> {
  const {
    search,
    defaultTopicId,
    preferredTemplate,
    loadCachedMission,
    saveCachedMission,
    resolveUserHash,
    onStage,
  } = args;

  const query = parsePlayQueryParams(search);
  const queryCtx: RoadmapStepContext | null =
    query.topicId || query.topicTitle || query.step !== undefined
      ? {
          topicId: query.topicId,
          topicTitle: query.topicTitle,
          step: query.step,
        }
      : null;
  const storedCtx = loadActiveRoadmapContext();
  const loaded = loadCachedMission() as MissionTagPayload | null;

  // Each lesson page can only show its own kind of content.
  const canReuse = (mission: MissionTagPayload) =>
    mission.templateType === preferredTemplate && shouldReuseLoadedMission(mission, query);

  if (loaded && canReuse(loaded)) {
    const resolvedCtx = extractMissionRoadmapContext(loaded, queryCtx || storedCtx);
    const enriched = attachRoadmapContextToMission(loaded, resolvedCtx);
    saveActiveRoadmapContext(resolvedCtx);
    saveCachedMission(enriched);
    return { mission: enriched, roadmapContext: resolvedCtx };
  }

  onStage?.(1);
  const activeUserHash = await resolveUserHash();
  onStage?.(2);

  // A lesson opened from a LINE card is already on the server; making another would be slow.
  const serverMission = await getActiveMission(activeUserHash).catch(() => null);
  if (serverMission && canReuse(serverMission)) {
    const resolvedCtx = extractMissionRoadmapContext(serverMission, queryCtx || storedCtx);
    const enriched = attachRoadmapContextToMission(serverMission, resolvedCtx);
    saveActiveRoadmapContext(resolvedCtx);
    saveCachedMission(enriched);
    return { mission: enriched, roadmapContext: resolvedCtx };
  }

  const generated = await generateMission(
    buildPlayFallbackGeneratePayload({
      userHash: activeUserHash,
      query,
      defaultTopicId,
      preferredTemplate,
    })
  );
  const resolvedCtx = extractMissionRoadmapContext(generated, queryCtx || storedCtx);
  const enriched = attachRoadmapContextToMission(generated, resolvedCtx);
  saveActiveRoadmapContext(resolvedCtx);
  saveCachedMission(enriched);
  return { mission: enriched, roadmapContext: resolvedCtx };
}
