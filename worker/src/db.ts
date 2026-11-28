import type {
  MissionTagPayload,
  ProofArtifact,
  TemplateType,
  UserProfile,
  VarkMode
} from '@sparkstep/shared';
import type { WorkerEnv } from './env.js';
import { getEnvValue } from './env.js';

export const RETENTION_DAYS = 90;

export function addDaysIso(from: Date, days: number): string {
  const d = new Date(from.getTime() + days * 24 * 60 * 60 * 1000);
  return d.toISOString();
}

function bangkokDateKey(input: Date | string): string {
  const date = typeof input === 'string' ? new Date(input) : input;
  return new Date(date.getTime() + 7 * 60 * 60 * 1000).toISOString().slice(0, 10);
}

function computeNextDailyStreak(
  existingStreak: number,
  proofs: ProofArtifact[],
  nowDate: Date
): number {
  const todayKey = bangkokDateKey(nowDate);
  const yesterdayKey = bangkokDateKey(new Date(nowDate.getTime() - 24 * 60 * 60 * 1000));
  const todayCount = proofs.filter((p) => bangkokDateKey(p.createdAt) === todayKey).length;
  if (todayCount >= 2 && existingStreak > 0) {
    return existingStreak;
  }
  const hadYesterday = proofs.some((p) => bangkokDateKey(p.createdAt) === yesterdayKey);
  if (hadYesterday && existingStreak > 0) {
    return existingStreak + 1;
  }
  return Math.max(1, existingStreak > 0 && todayCount <= 1 ? 1 : existingStreak);
}

export interface UpsertUserInput {
  userHash: string;
  displayName?: string;
  varkMode: VarkMode;
  consentCore: boolean;
  consentAi?: boolean;
  consentAnalytics?: boolean;
  dailyMinutes?: number;
}

export type ChatSessionState =
  | 'idle'
  | 'awaiting_pdpa'
  | 'learning_guide'
  | 'quiz_1'
  | 'quiz_2'
  | 'quiz_3'
  | 'choosing_topic'
  | 'awaiting_proof';

export interface ChatSession {
  userHash: string;
  state: ChatSessionState;
  quizAnswers: VarkMode[];
  activeMission: MissionTagPayload | null;
  updatedAt: string;
  expiresAt: string;
}

export interface UpsertChatSessionInput {
  userHash: string;
  state: ChatSessionState;
  quizAnswers?: VarkMode[];
  activeMission?: MissionTagPayload | null;
}

export interface StorageAdapter {
  readonly mode: 'd1' | 'local';
  getUser(userHash: string): Promise<UserProfile | null>;
  upsertUser(input: UpsertUserInput): Promise<UserProfile>;
  updateUserVark(userHash: string, varkMode: VarkMode): Promise<UserProfile>;
  incrementUserStreak(userHash: string): Promise<UserProfile | null>;
  deleteUserAndData(userHash: string): Promise<{ deletedUser: boolean; deletedProofs: number }>;
  purgeExpiredRecords(): Promise<{ deletedUsers: number; deletedProofs: number; deletedSessions: number }>;
  saveProof(artifact: ProofArtifact): Promise<ProofArtifact>;
  listProofsByUser(userHash: string): Promise<ProofArtifact[]>;
  getCachedMission(cacheKey: string): Promise<MissionTagPayload | null>;
  saveCachedMission(cacheKey: string, payload: MissionTagPayload): Promise<void>;
  getChatSession(userHash: string): Promise<ChatSession | null>;
  upsertChatSession(input: UpsertChatSessionInput): Promise<ChatSession>;
}

interface UserRow {
  user_hash: string;
  display_name: string;
  vark_mode: VarkMode;
  consent_core: number;
  consent_ai: number;
  consent_analytics: number;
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
  topic_title: string;
  template_type: TemplateType;
  vark_mode: VarkMode;
  sanitized_summary: string;
  redacted_pii_types: string;
  auditor_feedback: string;
  flex_message: string;
  created_at: string;
  expires_at: string;
}

interface MissionCacheRow {
  cache_key: string;
  topic_id: string;
  template_type: TemplateType;
  vark_mode: VarkMode;
  payload_json: string;
  source: string;
  created_at: string;
  expires_at: string;
}

interface ChatSessionRow {
  user_hash: string;
  state: ChatSessionState;
  quiz_answers_json: string;
  active_mission_json: string | null;
  updated_at: string;
  expires_at: string;
}

function mapUserRow(row: UserRow): UserProfile {
  return {
    userHash: row.user_hash,
    displayName: row.display_name,
    varkMode: row.vark_mode,
    consentCore: Boolean(row.consent_core),
    consentAi: Boolean(row.consent_ai),
    consentAnalytics: Boolean(row.consent_analytics),
    dailyMinutes: row.daily_minutes,
    streakCount: row.streak_count,
    createdAt: row.created_at,
    updatedAt: row.updated_at,
    expiresAt: row.expires_at
  };
}

function mapProofRow(row: ProofRow): ProofArtifact {
  return {
    id: row.id,
    userHash: row.user_hash,
    missionId: row.mission_id,
    topicTitle: row.topic_title,
    templateType: row.template_type,
    varkMode: row.vark_mode,
    sanitizedSummary: row.sanitized_summary,
    redactedPiiTypes: JSON.parse(row.redacted_pii_types) as string[],
    auditorFeedback: row.auditor_feedback,
    flexMessage: JSON.parse(row.flex_message) as Record<string, unknown>,
    createdAt: row.created_at,
    expiresAt: row.expires_at
  };
}

export class D1StorageAdapter implements StorageAdapter {
  readonly mode = 'd1' as const;

  constructor(private readonly db: D1Database) {}

  async getUser(userHash: string): Promise<UserProfile | null> {
    const now = new Date().toISOString();
    const row = await this.db
      .prepare('SELECT * FROM users WHERE user_hash = ? AND expires_at > ?')
      .bind(userHash, now)
      .first<UserRow>();
    return row ? mapUserRow(row) : null;
  }

  async upsertUser(input: UpsertUserInput): Promise<UserProfile> {
    const nowDate = new Date();
    const now = nowDate.toISOString();
    const expiresAt = addDaysIso(nowDate, RETENTION_DAYS);
    const existing = await this.getUser(input.userHash);

    const displayName = input.displayName?.trim() || existing?.displayName || 'ผู้เรียน SparkStep';
    const consentCore = input.consentCore ? 1 : 0;
    const consentAi = (input.consentAi ?? existing?.consentAi ?? false) ? 1 : 0;
    const consentAnalytics = (input.consentAnalytics ?? existing?.consentAnalytics ?? false) ? 1 : 0;
    const dailyMinutes = input.dailyMinutes ?? existing?.dailyMinutes ?? 5;
    const streakCount = existing?.streakCount ?? 0;
    const createdAt = existing?.createdAt ?? now;

    await this.db
      .prepare(
        `INSERT INTO users (
          user_hash, display_name, vark_mode, consent_core, consent_ai, consent_analytics,
          daily_minutes, streak_count, created_at, updated_at, expires_at
        ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
        ON CONFLICT(user_hash) DO UPDATE SET
          display_name = excluded.display_name,
          vark_mode = excluded.vark_mode,
          consent_core = excluded.consent_core,
          consent_ai = excluded.consent_ai,
          consent_analytics = excluded.consent_analytics,
          daily_minutes = excluded.daily_minutes,
          updated_at = excluded.updated_at,
          expires_at = excluded.expires_at`
      )
      .bind(
        input.userHash,
        displayName,
        input.varkMode,
        consentCore,
        consentAi,
        consentAnalytics,
        dailyMinutes,
        streakCount,
        createdAt,
        now,
        expiresAt
      )
      .run();

    return {
      userHash: input.userHash,
      displayName,
      varkMode: input.varkMode,
      consentCore: Boolean(consentCore),
      consentAi: Boolean(consentAi),
      consentAnalytics: Boolean(consentAnalytics),
      dailyMinutes,
      streakCount,
      createdAt,
      updatedAt: now,
      expiresAt
    };
  }

  async updateUserVark(userHash: string, varkMode: VarkMode): Promise<UserProfile> {
    const existing = await this.getUser(userHash);
    if (!existing) {
      return this.upsertUser({
        userHash,
        varkMode,
        consentCore: true
      });
    }
    const nowDate = new Date();
    const now = nowDate.toISOString();
    const expiresAt = addDaysIso(nowDate, RETENTION_DAYS);

    await this.db
      .prepare('UPDATE users SET vark_mode = ?, updated_at = ?, expires_at = ? WHERE user_hash = ?')
      .bind(varkMode, now, expiresAt, userHash)
      .run();

    return {
      ...existing,
      varkMode,
      updatedAt: now,
      expiresAt
    };
  }

  async incrementUserStreak(userHash: string): Promise<UserProfile | null> {
    const existing = await this.getUser(userHash);
    if (!existing) return null;
    const nowDate = new Date();
    const now = nowDate.toISOString();
    const expiresAt = addDaysIso(nowDate, RETENTION_DAYS);
    const proofs = await this.listProofsByUser(userHash);
    const nextStreak = computeNextDailyStreak(existing.streakCount, proofs, nowDate);

    await this.db
      .prepare('UPDATE users SET streak_count = ?, updated_at = ?, expires_at = ? WHERE user_hash = ?')
      .bind(nextStreak, now, expiresAt, userHash)
      .run();

    return {
      ...existing,
      streakCount: nextStreak,
      updatedAt: now,
      expiresAt
    };
  }

  async purgeExpiredRecords(): Promise<{
    deletedUsers: number;
    deletedProofs: number;
    deletedSessions: number;
  }> {
    const now = new Date().toISOString();
    const sessRes = await this.db
      .prepare('DELETE FROM chat_sessions WHERE expires_at <= ?')
      .bind(now)
      .run();
    const proofRes = await this.db
      .prepare('DELETE FROM proofs WHERE expires_at <= ?')
      .bind(now)
      .run();
    const userRes = await this.db
      .prepare('DELETE FROM users WHERE expires_at <= ?')
      .bind(now)
      .run();
    await this.db.prepare('DELETE FROM mission_cache WHERE expires_at <= ?').bind(now).run();
    return {
      deletedUsers: userRes.meta?.changes ?? 0,
      deletedProofs: proofRes.meta?.changes ?? 0,
      deletedSessions: sessRes.meta?.changes ?? 0
    };
  }

  async deleteUserAndData(
    userHash: string
  ): Promise<{ deletedUser: boolean; deletedProofs: number }> {
    await this.db
      .prepare('DELETE FROM chat_sessions WHERE user_hash = ?')
      .bind(userHash)
      .run();
    const proofsResult = await this.db
      .prepare('DELETE FROM proofs WHERE user_hash = ?')
      .bind(userHash)
      .run();
    const userResult = await this.db
      .prepare('DELETE FROM users WHERE user_hash = ?')
      .bind(userHash)
      .run();
    return {
      deletedUser: (userResult.meta?.changes ?? 0) > 0,
      deletedProofs: proofsResult.meta?.changes ?? 0
    };
  }

  async saveProof(artifact: ProofArtifact): Promise<ProofArtifact> {
    await this.db
      .prepare(
        `INSERT INTO proofs (
          id, user_hash, mission_id, topic_title, template_type, vark_mode,
          sanitized_summary, redacted_pii_types, auditor_feedback, flex_message,
          created_at, expires_at
        ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`
      )
      .bind(
        artifact.id,
        artifact.userHash,
        artifact.missionId,
        artifact.topicTitle,
        artifact.templateType,
        artifact.varkMode,
        artifact.sanitizedSummary,
        JSON.stringify(artifact.redactedPiiTypes),
        artifact.auditorFeedback,
        JSON.stringify(artifact.flexMessage),
        artifact.createdAt,
        artifact.expiresAt
      )
      .run();
    return artifact;
  }

  async listProofsByUser(userHash: string): Promise<ProofArtifact[]> {
    const now = new Date().toISOString();
    const res = await this.db
      .prepare(
        'SELECT * FROM proofs WHERE user_hash = ? AND expires_at > ? ORDER BY created_at DESC'
      )
      .bind(userHash, now)
      .all<ProofRow>();
    return (res.results ?? []).map(mapProofRow);
  }

  async getCachedMission(cacheKey: string): Promise<MissionTagPayload | null> {
    const now = new Date().toISOString();
    const row = await this.db
      .prepare('SELECT * FROM mission_cache WHERE cache_key = ? AND expires_at > ?')
      .bind(cacheKey, now)
      .first<MissionCacheRow>();
    if (!row) return null;
    return JSON.parse(row.payload_json) as MissionTagPayload;
  }

  async saveCachedMission(cacheKey: string, payload: MissionTagPayload): Promise<void> {
    const nowDate = new Date();
    const now = nowDate.toISOString();
    const expiresAt = addDaysIso(nowDate, RETENTION_DAYS);

    await this.db
      .prepare(
        `INSERT INTO mission_cache (
          cache_key, topic_id, template_type, vark_mode, payload_json, source, created_at, expires_at
        ) VALUES (?, ?, ?, ?, ?, ?, ?, ?)
        ON CONFLICT(cache_key) DO UPDATE SET
          payload_json = excluded.payload_json,
          source = excluded.source,
          created_at = excluded.created_at,
          expires_at = excluded.expires_at`
      )
      .bind(
        cacheKey,
        payload.topicId,
        payload.templateType,
        payload.varkMode,
        JSON.stringify(payload),
        payload.source,
        now,
        expiresAt
      )
      .run();
  }

  async getChatSession(userHash: string): Promise<ChatSession | null> {
    const now = new Date().toISOString();
    const row = await this.db
      .prepare('SELECT * FROM chat_sessions WHERE user_hash = ? AND expires_at > ?')
      .bind(userHash, now)
      .first<ChatSessionRow>();
    if (!row) return null;
    return {
      userHash: row.user_hash,
      state: row.state,
      quizAnswers: JSON.parse(row.quiz_answers_json || '[]') as VarkMode[],
      activeMission: row.active_mission_json
        ? (JSON.parse(row.active_mission_json) as MissionTagPayload)
        : null,
      updatedAt: row.updated_at,
      expiresAt: row.expires_at
    };
  }

  async upsertChatSession(input: UpsertChatSessionInput): Promise<ChatSession> {
    const nowDate = new Date();
    const updatedAt = nowDate.toISOString();
    const expiresAt = addDaysIso(nowDate, RETENTION_DAYS);
    const quizAnswers = input.quizAnswers ?? [];
    const activeMission = input.activeMission ?? null;

    await this.db
      .prepare(
        `INSERT INTO chat_sessions (
          user_hash, state, quiz_answers_json, active_mission_json, updated_at, expires_at
        ) VALUES (?, ?, ?, ?, ?, ?)
        ON CONFLICT(user_hash) DO UPDATE SET
          state = excluded.state,
          quiz_answers_json = excluded.quiz_answers_json,
          active_mission_json = excluded.active_mission_json,
          updated_at = excluded.updated_at,
          expires_at = excluded.expires_at`
      )
      .bind(
        input.userHash,
        input.state,
        JSON.stringify(quizAnswers),
        activeMission ? JSON.stringify(activeMission) : null,
        updatedAt,
        expiresAt
      )
      .run();

    return {
      userHash: input.userHash,
      state: input.state,
      quizAnswers,
      activeMission,
      updatedAt,
      expiresAt
    };
  }
}

interface LocalDbSnapshot {
  users: Record<string, UserProfile>;
  proofs: ProofArtifact[];
  missionCache: Record<string, { payload: MissionTagPayload; expiresAt: string }>;
  chatSessions: Record<string, ChatSession>;
}

const MEMORY_STORES = new Map<string, LocalDbSnapshot>();

function emptySnapshot(): LocalDbSnapshot {
  return {
    users: {},
    proofs: [],
    missionCache: {},
    chatSessions: {}
  };
}

export class LocalJsonStorageAdapter implements StorageAdapter {
  readonly mode = 'local' as const;
  private writeQueue: Promise<void> = Promise.resolve();
  private fallbackPath: string | null = null;
  private memoryFallback = false;

  constructor(private readonly filePath: string = '.local-d1.json') {}

  private isMemory(): boolean {
    return this.filePath === ':memory:' || this.memoryFallback;
  }

  private memoryKey(): string {
    return this.filePath === ':memory:' ? ':memory:' : `__fallback__:${this.filePath}`;
  }

  private async resolveTargetPath(): Promise<string> {
    if (this.fallbackPath) return this.fallbackPath;
    if (typeof process !== 'undefined' && process.env?.VERCEL === '1') {
      const os = await import('node:os');
      const path = await import('node:path');
      return path.join(os.tmpdir(), 'sparkstep-d1.json');
    }
    return this.filePath;
  }

  private async loadSnapshot(): Promise<LocalDbSnapshot> {
    if (this.isMemory()) {
      const key = this.memoryKey();
      let mem = MEMORY_STORES.get(key);
      if (!mem) {
        mem = emptySnapshot();
        MEMORY_STORES.set(key, mem);
      }
      return mem;
    }

    try {
      const fs = await import('node:fs/promises');
      const targetPath = await this.resolveTargetPath();
      const raw = await fs.readFile(targetPath, 'utf8');
      const parsed = JSON.parse(raw) as Partial<LocalDbSnapshot>;
      return {
        users: parsed.users ?? {},
        proofs: parsed.proofs ?? [],
        missionCache: parsed.missionCache ?? {},
        chatSessions: parsed.chatSessions ?? {}
      };
    } catch {
      return emptySnapshot();
    }
  }

  private async saveSnapshot(snapshot: LocalDbSnapshot): Promise<void> {
    if (this.isMemory()) {
      MEMORY_STORES.set(this.memoryKey(), snapshot);
      return;
    }

    const fs = await import('node:fs/promises');
    const path = await import('node:path');
    const os = await import('node:os');
    const targetPath = await this.resolveTargetPath();
    const serialized = JSON.stringify(snapshot, null, 2);

    try {
      const dir = path.dirname(targetPath);
      if (dir && dir !== '.') {
        await fs.mkdir(dir, { recursive: true });
      }
      await fs.writeFile(targetPath, serialized, 'utf8');
    } catch (err) {
      const code = (err as NodeJS.ErrnoException)?.code;
      const tmpPath = path.join(os.tmpdir(), 'sparkstep-d1.json');
      if ((code === 'EROFS' || code === 'EACCES' || code === 'EPERM') && targetPath !== tmpPath) {
        try {
          await fs.writeFile(tmpPath, serialized, 'utf8');
          this.fallbackPath = tmpPath;
          return;
        } catch {
          // Fall through to in-memory store
        }
      }
      this.memoryFallback = true;
      MEMORY_STORES.set(this.memoryKey(), snapshot);
    }
  }

  private withWriteLock<T>(fn: (snapshot: LocalDbSnapshot) => T | Promise<T>): Promise<T> {
    const next = this.writeQueue.then(async () => {
      const snapshot = await this.loadSnapshot();
      const result = await fn(snapshot);
      await this.saveSnapshot(snapshot);
      return result;
    });
    this.writeQueue = next.then(
      () => undefined,
      () => undefined
    );
    return next;
  }

  async getUser(userHash: string): Promise<UserProfile | null> {
    const snapshot = await this.loadSnapshot();
    const user = snapshot.users[userHash];
    if (!user) return null;
    if (user.expiresAt <= new Date().toISOString()) return null;
    return user;
  }

  async upsertUser(input: UpsertUserInput): Promise<UserProfile> {
    return this.withWriteLock((snapshot) => {
      const nowDate = new Date();
      const now = nowDate.toISOString();
      const expiresAt = addDaysIso(nowDate, RETENTION_DAYS);
      const existing = snapshot.users[input.userHash];
      const activeExisting =
        existing && existing.expiresAt > now ? existing : undefined;

      const user: UserProfile = {
        userHash: input.userHash,
        displayName:
          input.displayName?.trim() || activeExisting?.displayName || 'ผู้เรียน SparkStep',
        varkMode: input.varkMode,
        consentCore: Boolean(input.consentCore),
        consentAi: input.consentAi ?? activeExisting?.consentAi ?? false,
        consentAnalytics: input.consentAnalytics ?? activeExisting?.consentAnalytics ?? false,
        dailyMinutes: input.dailyMinutes ?? activeExisting?.dailyMinutes ?? 5,
        streakCount: activeExisting?.streakCount ?? 0,
        createdAt: activeExisting?.createdAt ?? now,
        updatedAt: now,
        expiresAt
      };
      snapshot.users[input.userHash] = user;
      return user;
    });
  }

  async updateUserVark(userHash: string, varkMode: VarkMode): Promise<UserProfile> {
    return this.withWriteLock(async (snapshot) => {
      const nowDate = new Date();
      const now = nowDate.toISOString();
      const expiresAt = addDaysIso(nowDate, RETENTION_DAYS);
      const existing = snapshot.users[userHash];

      const updated: UserProfile = existing
        ? {
            ...existing,
            varkMode,
            updatedAt: now,
            expiresAt
          }
        : {
            userHash,
            displayName: 'ผู้เรียน SparkStep',
            varkMode,
            consentCore: true,
            consentAi: false,
            consentAnalytics: false,
            dailyMinutes: 5,
            streakCount: 0,
            createdAt: now,
            updatedAt: now,
            expiresAt
          };

      snapshot.users[userHash] = updated;
      return updated;
    });
  }

  async incrementUserStreak(userHash: string): Promise<UserProfile | null> {
    return this.withWriteLock((snapshot) => {
      const nowDate = new Date();
      const now = nowDate.toISOString();
      const existing = snapshot.users[userHash];
      if (!existing || existing.expiresAt <= now) return null;
      const userProofs = snapshot.proofs.filter((p) => p.userHash === userHash && p.expiresAt > now);
      const nextStreak = computeNextDailyStreak(existing.streakCount, userProofs, nowDate);
      const updated: UserProfile = {
        ...existing,
        streakCount: nextStreak,
        updatedAt: now,
        expiresAt: addDaysIso(nowDate, RETENTION_DAYS)
      };
      snapshot.users[userHash] = updated;
      return updated;
    });
  }

  async purgeExpiredRecords(): Promise<{
    deletedUsers: number;
    deletedProofs: number;
    deletedSessions: number;
  }> {
    return this.withWriteLock((snapshot) => {
      const now = new Date().toISOString();
      let deletedUsers = 0;
      let deletedSessions = 0;

      for (const [k, u] of Object.entries(snapshot.users)) {
        if (u.expiresAt <= now) {
          delete snapshot.users[k];
          deletedUsers += 1;
        }
      }
      for (const [k, s] of Object.entries(snapshot.chatSessions)) {
        if (s.expiresAt <= now) {
          delete snapshot.chatSessions[k];
          deletedSessions += 1;
        }
      }
      for (const [k, m] of Object.entries(snapshot.missionCache)) {
        if (m.expiresAt <= now) {
          delete snapshot.missionCache[k];
        }
      }
      const beforeProofs = snapshot.proofs.length;
      snapshot.proofs = snapshot.proofs.filter((p) => p.expiresAt > now);
      const deletedProofs = beforeProofs - snapshot.proofs.length;

      return { deletedUsers, deletedProofs, deletedSessions };
    });
  }

  async deleteUserAndData(
    userHash: string
  ): Promise<{ deletedUser: boolean; deletedProofs: number }> {
    return this.withWriteLock((snapshot) => {
      const deletedUser = Boolean(snapshot.users[userHash]);
      delete snapshot.users[userHash];
      delete snapshot.chatSessions[userHash];
      const before = snapshot.proofs.length;
      snapshot.proofs = snapshot.proofs.filter((p) => p.userHash !== userHash);
      const deletedProofs = before - snapshot.proofs.length;
      return { deletedUser, deletedProofs };
    });
  }

  async saveProof(artifact: ProofArtifact): Promise<ProofArtifact> {
    return this.withWriteLock((snapshot) => {
      snapshot.proofs.unshift(artifact);
      return artifact;
    });
  }

  async listProofsByUser(userHash: string): Promise<ProofArtifact[]> {
    const snapshot = await this.loadSnapshot();
    const now = new Date().toISOString();
    return snapshot.proofs
      .filter((p) => p.userHash === userHash && p.expiresAt > now)
      .sort((a, b) => b.createdAt.localeCompare(a.createdAt));
  }

  async getCachedMission(cacheKey: string): Promise<MissionTagPayload | null> {
    const snapshot = await this.loadSnapshot();
    const entry = snapshot.missionCache[cacheKey];
    if (!entry) return null;
    if (entry.expiresAt <= new Date().toISOString()) return null;
    return entry.payload;
  }

  async saveCachedMission(cacheKey: string, payload: MissionTagPayload): Promise<void> {
    await this.withWriteLock((snapshot) => {
      snapshot.missionCache[cacheKey] = {
        payload,
        expiresAt: addDaysIso(new Date(), RETENTION_DAYS)
      };
    });
  }

  async getChatSession(userHash: string): Promise<ChatSession | null> {
    const snapshot = await this.loadSnapshot();
    const session = snapshot.chatSessions[userHash];
    if (!session) return null;
    if (session.expiresAt <= new Date().toISOString()) return null;
    return session;
  }

  async upsertChatSession(input: UpsertChatSessionInput): Promise<ChatSession> {
    return this.withWriteLock((snapshot) => {
      const nowDate = new Date();
      const updatedAt = nowDate.toISOString();
      const expiresAt = addDaysIso(nowDate, RETENTION_DAYS);
      const session: ChatSession = {
        userHash: input.userHash,
        state: input.state,
        quizAnswers: input.quizAnswers ?? [],
        activeMission: input.activeMission ?? null,
        updatedAt,
        expiresAt
      };
      snapshot.chatSessions[input.userHash] = session;
      return session;
    });
  }
}

export function createStorageAdapter(
  env?: WorkerEnv,
  overrideLocalPath?: string
): StorageAdapter {
  if (env?.DB) {
    return new D1StorageAdapter(env.DB);
  }
  const dbPath =
    overrideLocalPath ?? getEnvValue(env, 'LOCAL_DB_PATH') ?? '.local-d1.json';
  return new LocalJsonStorageAdapter(dbPath);
}
