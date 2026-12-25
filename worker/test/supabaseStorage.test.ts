import assert from 'node:assert/strict';
import test from 'node:test';
import type { MissionTagPayload, ProofArtifact } from '@sparkstep/shared';
import { createStorageAdapter } from '../src/db.js';
import type { WorkerEnv } from '../src/env.js';
import { StorageError } from '../src/storageError.js';
import { SupabaseStorageAdapter } from '../src/supabaseStorage.js';

const URL_BASE = 'https://demo.supabase.co';
const SECRET = 'sb_secret_test_value';
const PRIMARY_KEYS: Record<string, string> = {
  users: 'user_hash',
  proofs: 'id',
  roadmaps: 'roadmap_key',
  mission_cache: 'cache_key',
  chat_sessions: 'user_hash'
};

type Row = Record<string, unknown>;

/** In-memory PostgREST covering the filters the adapter uses. */
function fakePostgrest() {
  const tables: Record<string, Row[]> = {};
  const keysSeen = new Set<string | null>();
  const matches = (row: Row, params: URLSearchParams) =>
    [...params].every(([column, raw]) => {
      if (['select', 'order', 'limit', 'on_conflict', 'columns'].includes(column)) return true;
      const dot = raw.indexOf('.');
      const op = raw.slice(0, dot);
      const value = raw.slice(dot + 1);
      if (op === 'eq') return String(row[column]) === value;
      const diff = Date.parse(String(row[column])) - Date.parse(value);
      if (op === 'gt') return diff > 0;
      if (op === 'lte') return diff <= 0;
      throw new Error(`fake does not support ${column}=${raw}`);
    });

  const fetchImpl: typeof fetch = async (input, init) => {
    const url = new URL(String(input));
    const headers = new Headers(init?.headers);
    keysSeen.add(headers.get('apikey'));
    const table = url.pathname.split('/').pop() ?? '';
    const key = PRIMARY_KEYS[table];
    assert.ok(key, `unknown table ${table}`);
    const rows = (tables[table] ??= []);
    const method = init?.method ?? 'GET';
    const reply = (status: number, body: unknown, count?: number) =>
      new Response(body === null ? null : JSON.stringify(body), {
        status,
        headers: {
          'Content-Type': 'application/json',
          ...(count === undefined ? {} : { 'Content-Range': `*/${count}` })
        }
      });

    if (method === 'GET') {
      let found = rows.filter((r) => matches(r, url.searchParams));
      if (url.searchParams.get('order') === 'created_at.desc') {
        found = [...found].sort(
          (a, b) => Date.parse(String(b.created_at)) - Date.parse(String(a.created_at))
        );
      }
      const limit = Number(url.searchParams.get('limit') ?? found.length);
      return reply(200, found.slice(0, limit));
    }
    if (method === 'POST') {
      const row = JSON.parse(String(init?.body)) as Row;
      for (const column of ['created_at', 'updated_at', 'expires_at']) {
        if (row[column]) row[column] = String(row[column]).replace('Z', '+00:00');
      }
      const index = rows.findIndex((r) => r[key] === row[key]);
      if (index < 0) rows.push(row);
      else if (headers.get('prefer')?.includes('merge-duplicates')) rows[index] = { ...rows[index], ...row };
      else return reply(409, { code: '23505', message: 'duplicate key' });
      return reply(201, null);
    }
    if (method === 'PATCH') {
      const patch = JSON.parse(String(init?.body)) as Row;
      rows.filter((r) => matches(r, url.searchParams)).forEach((r) => Object.assign(r, patch));
      return reply(204, null);
    }
    if (method === 'DELETE') {
      const kept = rows.filter((r) => !matches(r, url.searchParams));
      tables[table] = kept;
      return reply(204, null, rows.length - kept.length);
    }
    throw new Error(`fake does not support ${method}`);
  };
  return { tables, keysSeen, fetchImpl };
}

function setup() {
  const db = fakePostgrest();
  const storage = new SupabaseStorageAdapter({
    url: URL_BASE,
    secretKey: SECRET,
    fetchImpl: db.fetchImpl
  });
  return { db, storage };
}

const mission = {
  missionId: 'm_1',
  topicId: 'sleep-quality-101',
  templateType: 'read',
  varkMode: 'R',
  route: '/play/read',
  source: 'fallback_cache',
  safetyPassed: true,
  tags: { '[[TOPIC_TITLE]]': 'นอนหลับ' }
} as unknown as MissionTagPayload;

function proof(id: string, userHash: string, createdAt = new Date()): ProofArtifact {
  return {
    id,
    userHash,
    missionId: 'm_1',
    topicId: 'sleep-quality-101',
    roadmapStep: 1,
    topicTitle: 'นอนหลับ',
    templateType: 'read',
    varkMode: 'R',
    sanitizedSummary: 'งดกาแฟหลังบ่ายสอง',
    redactedPiiTypes: ['phone'],
    auditorFeedback: 'ดีมาก',
    flexMessage: { type: 'flex', contents: { type: 'bubble' } },
    createdAt: createdAt.toISOString(),
    expiresAt: new Date(createdAt.getTime() + 90 * 86_400_000).toISOString()
  };
}

test('Supabase: user profile round trip keeps streak and creation date', async () => {
  const { db, storage } = setup();
  assert.equal(await storage.getUser('u1'), null);
  const created = await storage.upsertUser({ userHash: 'u1', varkMode: 'V', consentCore: true });
  assert.deepEqual(await storage.getUser('u1'), created);

  await storage.saveProof(proof('p1', 'u1'));
  assert.equal((await storage.incrementUserStreak('u1'))?.streakCount, 1);
  await storage.updateUserVark('u1', 'K');
  const again = await storage.upsertUser({ userHash: 'u1', varkMode: 'A', consentCore: true });
  assert.equal(again.streakCount, 1);
  assert.equal(again.createdAt, created.createdAt);
  assert.equal(await storage.incrementUserStreak('nobody'), null);
  assert.deepEqual([...db.keysSeen], [SECRET]);
});

test('Supabase: proofs, lesson cache, chat session and roadmap round trip', async () => {
  const { storage } = setup();
  const older = proof('p1', 'u1', new Date(Date.now() - 60_000));
  const newer = proof('p2', 'u1');
  await storage.saveProof(older);
  await storage.saveProof(newer);
  await storage.saveProof(proof('p3', 'u2'));
  assert.deepEqual(await storage.listProofsByUser('u1'), [newer, older]);

  await storage.saveCachedMission('k1', mission);
  assert.deepEqual(await storage.getCachedMission('k1'), mission);
  assert.equal(await storage.getCachedMission('k2'), null);

  const session = await storage.upsertChatSession({
    userHash: 'u1',
    state: 'awaiting_proof',
    quizAnswers: ['V'],
    activeMission: mission
  });
  assert.deepEqual(await storage.getChatSession('u1'), session);
  await storage.upsertChatSession({ userHash: 'u1', state: 'idle' });
  assert.equal((await storage.getChatSession('u1'))?.activeMission, null);

  const steps = [{ title: 'เริ่ม', goal: 'เข้าใจ' }];
  const saved = await storage.saveRoadmap({ userHash: 'u1', topicId: 't1', topicTitle: 'หัวข้อ', steps });
  assert.deepEqual(await storage.getRoadmap('u1', 't1'), saved);
  assert.equal(await storage.getRoadmap('u2', 't1'), null);
});

test('Supabase: expired records are hidden, then purged with counts', async () => {
  const { db, storage } = setup();
  await storage.upsertUser({ userHash: 'u1', varkMode: 'V', consentCore: true });
  await storage.saveProof(proof('old', 'u1', new Date(Date.now() - 91 * 86_400_000)));
  await storage.saveProof(proof('new', 'u1'));
  assert.deepEqual((await storage.listProofsByUser('u1')).map((p) => p.id), ['new']);

  db.tables.users[0].expires_at = '2020-01-01T00:00:00+00:00';
  assert.equal(await storage.getUser('u1'), null);
  assert.deepEqual(await storage.purgeExpiredRecords(), {
    deletedUsers: 1,
    deletedProofs: 1,
    deletedSessions: 0
  });
  assert.equal(db.tables.proofs.length, 1);
});

test('Supabase: delete-all removes one learner and leaves the others', async () => {
  const { db, storage } = setup();
  for (const userHash of ['u1', 'u2']) {
    await storage.upsertUser({ userHash, varkMode: 'V', consentCore: true });
    await storage.saveProof(proof(`p_${userHash}`, userHash));
    await storage.upsertChatSession({ userHash, state: 'idle' });
    await storage.saveRoadmap({ userHash, topicId: 't', topicTitle: 't', steps: [] });
  }
  assert.deepEqual(await storage.deleteUserAndData('u1'), { deletedUser: true, deletedProofs: 1 });
  for (const table of ['users', 'proofs', 'chat_sessions', 'roadmaps']) {
    assert.deepEqual(db.tables[table].map((r) => r.user_hash), ['u2'], table);
  }
  assert.deepEqual(await storage.deleteUserAndData('u1'), { deletedUser: false, deletedProofs: 0 });
});

test('Supabase: database and network failures surface as StorageError without the key', async () => {
  const failing: Array<typeof fetch> = [
    async () =>
      new Response(JSON.stringify({ code: '42P01', message: 'relation does not exist' }), {
        status: 404,
        headers: { 'Content-Type': 'application/json' }
      }),
    async () => {
      throw new TypeError('fetch failed');
    }
  ];
  for (const fetchImpl of failing) {
    const storage = new SupabaseStorageAdapter({ url: URL_BASE, secretKey: SECRET, fetchImpl });
    for (const call of [
      () => storage.checkConnection(),
      () => storage.saveProof(proof('p', 'u1')),
      () => storage.deleteUserAndData('u1')
    ]) {
      await assert.rejects(call, (err: unknown) => {
        assert.ok(err instanceof StorageError);
        assert.ok(!`${err.message} ${String(err.cause)}`.includes(SECRET));
        return true;
      });
    }
  }
});

test('Storage selection: local by default, Supabase when complete, error when half set', () => {
  const env = (values: Partial<WorkerEnv>) => values as WorkerEnv;
  assert.equal(createStorageAdapter(env({}), ':memory:').mode, 'local');
  const full = env({ SUPABASE_URL: URL_BASE, SUPABASE_SECRET_KEY: SECRET });
  assert.equal(createStorageAdapter(full).mode, 'supabase');
  assert.equal(createStorageAdapter(full), createStorageAdapter(full));
  assert.throws(() => createStorageAdapter(env({ SUPABASE_URL: URL_BASE })), StorageError);
  assert.throws(() => createStorageAdapter(env({ SUPABASE_SECRET_KEY: SECRET })), StorageError);
  assert.throws(
    () => createStorageAdapter(env({ SUPABASE_URL: 'not a url', SUPABASE_SECRET_KEY: SECRET })),
    StorageError
  );
});
