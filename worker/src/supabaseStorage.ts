import type {
  MissionTagPayload,
  ProofArtifact,
  TemplateType,
  UserProfile,
  VarkMode
} from '@sparkstep/shared';
import { createClient, type SupabaseClient } from '@supabase/supabase-js';
import {
  addDaysIso,
  buildRoadmapKey,
  computeNextDailyStreak,
  RETENTION_DAYS,
  type ChatSession,
  type ChatSessionState,
  type PersistedRoadmap,
  type PersistedRoadmapStep,
  type SaveRoadmapInput,
  type StorageAdapter,
  type UpsertChatSessionInput,
  type UpsertUserInput
} from './db.js';
import { StorageError } from './storageError.js';

const REQUEST_TIMEOUT_MS = 8000;

type Table = 'users' | 'proofs' | 'roadmaps' | 'mission_cache' | 'chat_sessions';

interface UserRow {
  user_hash: string;
  display_name: string;
  vark_mode: VarkMode;
  consent_core: boolean;
  consent_ai: boolean;
  consent_analytics: boolean;
  daily_minutes: number;
  streak_count: number;
  created_at: string;
  updated_at: string;
  expires_at: string;
}

interface ProofRow {
  id: string;
  user_hash: string;
  mission_id: string;
  topic_id: string | null;
  roadmap_step: number | null;
  topic_title: string;
  template_type: TemplateType;
  vark_mode: VarkMode;
  sanitized_summary: string;
  redacted_pii_types: string[];
  auditor_feedback: string;
  flex_message: Record<string, unknown>;
  created_at: string;
  expires_at: string;
}

interface RoadmapRow {
  user_hash: string;
  topic_id: string;
  topic_title: string;
  steps: PersistedRoadmapStep[];
  created_at: string;
  updated_at: string;
  expires_at: string;
}

interface ChatSessionRow {
  user_hash: string;
  state: ChatSessionState;
  quiz_answers: VarkMode[] | null;
  active_mission: MissionTagPayload | null;
  updated_at: string;
  expires_at: string;
}

interface DbResult {
  data: unknown;
  count?: number | null;
  error: { message?: string; code?: string } | null;
}

/** Postgres returns "+00:00" offsets; the app compares ISO strings ending in "Z". */
function toIso(value: string): string {
  return new Date(value).toISOString();
}

function mapUser(row: UserRow): UserProfile {
  return {
    userHash: row.user_hash,
    displayName: row.display_name,
    varkMode: row.vark_mode,
    consentCore: row.consent_core,
    consentAi: row.consent_ai,
    consentAnalytics: row.consent_analytics,
    dailyMinutes: row.daily_minutes,
    streakCount: row.streak_count,
    createdAt: toIso(row.created_at),
    updatedAt: toIso(row.updated_at),
    expiresAt: toIso(row.expires_at)
  };
}

function mapProof(row: ProofRow): ProofArtifact {
  return {
    id: row.id,
    userHash: row.user_hash,
    missionId: row.mission_id,
    ...(row.topic_id?.trim() ? { topicId: row.topic_id } : {}),
    ...(row.roadmap_step !== null ? { roadmapStep: row.roadmap_step } : {}),
    topicTitle: row.topic_title,
    templateType: row.template_type,
    varkMode: row.vark_mode,
    sanitizedSummary: row.sanitized_summary,
    redactedPiiTypes: row.redacted_pii_types,
    auditorFeedback: row.auditor_feedback,
    flexMessage: row.flex_message,
    createdAt: toIso(row.created_at),
    expiresAt: toIso(row.expires_at)
  };
}

export interface SupabaseStorageOptions {
  url: string;
  secretKey: string;
  fetchImpl?: typeof fetch;
}

export class SupabaseStorageAdapter implements StorageAdapter {
  readonly mode = 'supabase' as const;
  private readonly client: SupabaseClient;

  constructor(options: SupabaseStorageOptions) {
    try {
      this.client = createClient(options.url, options.secretKey, {
        auth: { persistSession: false, autoRefreshToken: false, detectSessionInUrl: false },
        // Built-in retries back off for about 7s, which would use up LINE's reply window.
        db: { timeout: REQUEST_TIMEOUT_MS, retry: false },
        ...(options.fetchImpl ? { global: { fetch: options.fetchImpl } } : {})
      });
    } catch {
      throw new StorageError('SUPABASE_URL is not a valid project URL');
    }
  }

  /** Every request goes through here so that no database failure is mistaken for "no data". */
  private async run(action: string, request: PromiseLike<DbResult>): Promise<DbResult> {
    let result: DbResult;
    try {
      result = await request;
    } catch {
      throw new StorageError(`Supabase ${action} failed: could not reach the database`);
    }
    if (result.error) {
      const detail = result.error.code || 'no connection, or the URL or key is wrong';
      throw new StorageError(`Supabase ${action} failed (${detail})`, {
        cause: result.error.message
      });
    }
    return result;
  }

  private async upsert(table: Table, key: string, row: Record<string, unknown>): Promise<void> {
    await this.run(
      `write to ${table}`,
      this.client.from(table).upsert(row, { onConflict: key })
    );
  }

  private async findLive<Row>(table: Table, key: string, value: string): Promise<Row | null> {
    const { data } = await this.run(
      `read from ${table}`,
      this.client
        .from(table)
        .select('*')
        .eq(key, value)
        .gt('expires_at', new Date().toISOString())
        .limit(1)
    );
    return ((data as Row[] | null) ?? [])[0] ?? null;
  }

  private async deleteByUser(table: Table, userHash: string): Promise<number> {
    const { count } = await this.run(
      `delete from ${table}`,
      this.client.from(table).delete({ count: 'exact' }).eq('user_hash', userHash)
    );
    return count ?? 0;
  }

  private async deleteExpired(table: Table, now: string): Promise<number> {
    const { count } = await this.run(
      `purge of ${table}`,
      this.client.from(table).delete({ count: 'exact' }).lte('expires_at', now)
    );
    return count ?? 0;
  }

  async checkConnection(): Promise<void> {
    await this.run('connection check', this.client.from('users').select('user_hash').limit(1));
  }

  async getUser(userHash: string): Promise<UserProfile | null> {
    const row = await this.findLive<UserRow>('users', 'user_hash', userHash);
    return row ? mapUser(row) : null;
  }

  async upsertUser(input: UpsertUserInput): Promise<UserProfile> {
    const nowDate = new Date();
    const now = nowDate.toISOString();
    const existing = await this.getUser(input.userHash);
    const user: UserProfile = {
      userHash: input.userHash,
      displayName: input.displayName?.trim() || existing?.displayName || 'ผู้เรียน 1st-ep',
      varkMode: input.varkMode,
      consentCore: input.consentCore,
      consentAi: input.consentAi ?? existing?.consentAi ?? false,
      consentAnalytics: input.consentAnalytics ?? existing?.consentAnalytics ?? false,
      dailyMinutes: input.dailyMinutes ?? existing?.dailyMinutes ?? 5,
      streakCount: existing?.streakCount ?? 0,
      createdAt: existing?.createdAt ?? now,
      updatedAt: now,
      expiresAt: addDaysIso(nowDate, RETENTION_DAYS)
    };
    await this.upsert('users', 'user_hash', {
      user_hash: user.userHash,
      display_name: user.displayName,
      vark_mode: user.varkMode,
      consent_core: user.consentCore,
      consent_ai: user.consentAi,
      consent_analytics: user.consentAnalytics,
      daily_minutes: user.dailyMinutes,
      streak_count: user.streakCount,
      created_at: user.createdAt,
      updated_at: user.updatedAt,
      expires_at: user.expiresAt
    });
    return user;
  }

  async updateUserVark(userHash: string, varkMode: VarkMode): Promise<UserProfile> {
    const existing = await this.getUser(userHash);
    if (!existing) return this.upsertUser({ userHash, varkMode, consentCore: true });
    const nowDate = new Date();
    const updatedAt = nowDate.toISOString();
    const expiresAt = addDaysIso(nowDate, RETENTION_DAYS);
    await this.run(
      'update of users',
      this.client
        .from('users')
        .update({ vark_mode: varkMode, updated_at: updatedAt, expires_at: expiresAt })
        .eq('user_hash', userHash)
    );
    return { ...existing, varkMode, updatedAt, expiresAt };
  }

  async incrementUserStreak(userHash: string): Promise<UserProfile | null> {
    const existing = await this.getUser(userHash);
    if (!existing) return null;
    const nowDate = new Date();
    const updatedAt = nowDate.toISOString();
    const expiresAt = addDaysIso(nowDate, RETENTION_DAYS);
    const proofs = await this.listProofsByUser(userHash);
    const streakCount = computeNextDailyStreak(existing.streakCount, proofs, nowDate);
    await this.run(
      'update of users',
      this.client
        .from('users')
        .update({ streak_count: streakCount, updated_at: updatedAt, expires_at: expiresAt })
        .eq('user_hash', userHash)
    );
    return { ...existing, streakCount, updatedAt, expiresAt };
  }

  async deleteUserAndData(
    userHash: string
  ): Promise<{ deletedUser: boolean; deletedProofs: number }> {
    // The profile goes last: if an earlier step fails, the user can still ask again.
    const [deletedProofs] = await Promise.all([
      this.deleteByUser('proofs', userHash),
      this.deleteByUser('roadmaps', userHash),
      this.deleteByUser('chat_sessions', userHash)
    ]);
    const deletedUsers = await this.deleteByUser('users', userHash);
    return { deletedUser: deletedUsers > 0, deletedProofs };
  }

  async purgeExpiredRecords(): Promise<{
    deletedUsers: number;
    deletedProofs: number;
    deletedSessions: number;
  }> {
    const now = new Date().toISOString();
    const [deletedUsers, deletedProofs, deletedSessions] = await Promise.all([
      this.deleteExpired('users', now),
      this.deleteExpired('proofs', now),
      this.deleteExpired('chat_sessions', now),
      this.deleteExpired('mission_cache', now),
      this.deleteExpired('roadmaps', now)
    ]);
    return { deletedUsers, deletedProofs, deletedSessions };
  }

  async saveProof(artifact: ProofArtifact): Promise<ProofArtifact> {
    await this.run(
      'write to proofs',
      this.client.from('proofs').insert({
        id: artifact.id,
        user_hash: artifact.userHash,
        mission_id: artifact.missionId,
        topic_id: artifact.topicId ?? null,
        roadmap_step: artifact.roadmapStep ?? null,
        topic_title: artifact.topicTitle,
        template_type: artifact.templateType,
        vark_mode: artifact.varkMode,
        sanitized_summary: artifact.sanitizedSummary,
        redacted_pii_types: artifact.redactedPiiTypes,
        auditor_feedback: artifact.auditorFeedback,
        flex_message: artifact.flexMessage,
        created_at: artifact.createdAt,
        expires_at: artifact.expiresAt
      })
    );
    return artifact;
  }

  async listProofsByUser(userHash: string): Promise<ProofArtifact[]> {
    const { data } = await this.run(
      'read from proofs',
      this.client
        .from('proofs')
        .select('*')
        .eq('user_hash', userHash)
        .gt('expires_at', new Date().toISOString())
        .order('created_at', { ascending: false })
    );
    return ((data as ProofRow[] | null) ?? []).map(mapProof);
  }

  async getCachedMission(cacheKey: string): Promise<MissionTagPayload | null> {
    const row = await this.findLive<{ payload: MissionTagPayload }>(
      'mission_cache',
      'cache_key',
      cacheKey
    );
    return row?.payload ?? null;
  }

  async saveCachedMission(cacheKey: string, payload: MissionTagPayload): Promise<void> {
    const nowDate = new Date();
    await this.upsert('mission_cache', 'cache_key', {
      cache_key: cacheKey,
      topic_id: payload.topicId,
      template_type: payload.templateType,
      vark_mode: payload.varkMode,
      payload,
      source: payload.source,
      created_at: nowDate.toISOString(),
      expires_at: addDaysIso(nowDate, RETENTION_DAYS)
    });
  }

  async getChatSession(userHash: string): Promise<ChatSession | null> {
    const row = await this.findLive<ChatSessionRow>('chat_sessions', 'user_hash', userHash);
    if (!row) return null;
    return {
      userHash: row.user_hash,
      state: row.state,
      quizAnswers: row.quiz_answers ?? [],
      activeMission: row.active_mission,
      updatedAt: toIso(row.updated_at),
      expiresAt: toIso(row.expires_at)
    };
  }

  async upsertChatSession(input: UpsertChatSessionInput): Promise<ChatSession> {
    const nowDate = new Date();
    const session: ChatSession = {
      userHash: input.userHash,
      state: input.state,
      quizAnswers: input.quizAnswers ?? [],
      activeMission: input.activeMission ?? null,
      updatedAt: nowDate.toISOString(),
      expiresAt: addDaysIso(nowDate, RETENTION_DAYS)
    };
    await this.upsert('chat_sessions', 'user_hash', {
      user_hash: session.userHash,
      state: session.state,
      quiz_answers: session.quizAnswers,
      active_mission: session.activeMission,
      updated_at: session.updatedAt,
      expires_at: session.expiresAt
    });
    return session;
  }

  async getRoadmap(userHash: string, topicId: string): Promise<PersistedRoadmap | null> {
    const row = await this.findLive<RoadmapRow>(
      'roadmaps',
      'roadmap_key',
      buildRoadmapKey(userHash, topicId)
    );
    if (!row) return null;
    return {
      userHash: row.user_hash,
      topicId: row.topic_id,
      topicTitle: row.topic_title,
      steps: row.steps,
      createdAt: toIso(row.created_at),
      updatedAt: toIso(row.updated_at),
      expiresAt: toIso(row.expires_at)
    };
  }

  async saveRoadmap(input: SaveRoadmapInput): Promise<PersistedRoadmap> {
    const nowDate = new Date();
    const now = nowDate.toISOString();
    const existing = await this.getRoadmap(input.userHash, input.topicId);
    const roadmap: PersistedRoadmap = {
      userHash: input.userHash,
      topicId: input.topicId,
      topicTitle: input.topicTitle,
      steps: input.steps,
      createdAt: existing?.createdAt ?? now,
      updatedAt: now,
      expiresAt: addDaysIso(nowDate, RETENTION_DAYS)
    };
    await this.upsert('roadmaps', 'roadmap_key', {
      roadmap_key: buildRoadmapKey(input.userHash, input.topicId),
      user_hash: roadmap.userHash,
      topic_id: roadmap.topicId,
      topic_title: roadmap.topicTitle,
      steps: roadmap.steps,
      created_at: roadmap.createdAt,
      updated_at: roadmap.updatedAt,
      expires_at: roadmap.expiresAt
    });
    return roadmap;
  }
}
