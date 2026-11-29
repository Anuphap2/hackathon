-- 1st-ep (SparkStep) Cloudflare D1 Schema
-- Retention policy: 90-day expires_at across user, proof, mission cache, and chat session tables.

CREATE TABLE IF NOT EXISTS users (
  user_hash TEXT PRIMARY KEY,
  display_name TEXT NOT NULL DEFAULT 'Learner',
  vark_mode TEXT NOT NULL CHECK (vark_mode IN ('V', 'A', 'R', 'K')),
  consent_core INTEGER NOT NULL DEFAULT 1,
  consent_ai INTEGER NOT NULL DEFAULT 0,
  consent_analytics INTEGER NOT NULL DEFAULT 0,
  daily_minutes INTEGER NOT NULL DEFAULT 5,
  streak_count INTEGER NOT NULL DEFAULT 0,
  created_at TEXT NOT NULL,
  updated_at TEXT NOT NULL,
  expires_at TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS proofs (
  id TEXT PRIMARY KEY,
  user_hash TEXT NOT NULL,
  mission_id TEXT NOT NULL,
  topic_id TEXT,
  roadmap_step INTEGER,
  topic_title TEXT NOT NULL,
  template_type TEXT NOT NULL CHECK (template_type IN ('matching', 'visual', 'read', 'audio')),
  vark_mode TEXT NOT NULL CHECK (vark_mode IN ('V', 'A', 'R', 'K')),
  sanitized_summary TEXT NOT NULL,
  redacted_pii_types TEXT NOT NULL DEFAULT '[]',
  auditor_feedback TEXT NOT NULL,
  flex_message TEXT NOT NULL,
  created_at TEXT NOT NULL,
  expires_at TEXT NOT NULL
);

CREATE INDEX IF NOT EXISTS idx_proofs_user_hash ON proofs(user_hash, created_at DESC);

CREATE TABLE IF NOT EXISTS roadmaps (
  roadmap_key TEXT PRIMARY KEY,
  user_hash TEXT NOT NULL,
  topic_id TEXT NOT NULL,
  topic_title TEXT NOT NULL,
  steps_json TEXT NOT NULL,
  created_at TEXT NOT NULL,
  updated_at TEXT NOT NULL,
  expires_at TEXT NOT NULL
);

CREATE INDEX IF NOT EXISTS idx_roadmaps_user_topic ON roadmaps(user_hash, topic_id);

CREATE TABLE IF NOT EXISTS mission_cache (
  cache_key TEXT PRIMARY KEY,
  topic_id TEXT NOT NULL,
  template_type TEXT NOT NULL CHECK (template_type IN ('matching', 'visual', 'read', 'audio')),
  vark_mode TEXT NOT NULL CHECK (vark_mode IN ('V', 'A', 'R', 'K')),
  payload_json TEXT NOT NULL,
  source TEXT NOT NULL,
  created_at TEXT NOT NULL,
  expires_at TEXT NOT NULL
);

CREATE INDEX IF NOT EXISTS idx_mission_cache_expires ON mission_cache(expires_at);

CREATE TABLE IF NOT EXISTS chat_sessions (
  user_hash TEXT PRIMARY KEY,
  state TEXT NOT NULL DEFAULT 'idle',
  quiz_answers_json TEXT NOT NULL DEFAULT '[]',
  active_mission_json TEXT,
  updated_at TEXT NOT NULL,
  expires_at TEXT NOT NULL
);
