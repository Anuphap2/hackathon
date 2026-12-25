# Team Playtest Implementation Plan

> **For agentic workers:** execute natively, task by task (superpowers:executing-plans). The owner approved the spec and said to start.

**Goal:** Teammates can finish a whole learning plan from LINE or the web and keep their progress.

**Architecture:** A Supabase adapter implements the existing `StorageAdapter`. The server decides `passed` for each summary; only passed summaries are saved, which is what unlocks levels. LINE lessons use the same roadmap builder as the web.

**Tech Stack:** Hono, Next.js 15, TypeScript, `@supabase/supabase-js`, node:test.

**Spec:** `docs/superpowers/specs/2026-12-25-team-playtest-design.md`

## Global Constraints

- `SUPABASE_URL` and `SUPABASE_SECRET_KEY` are server-only; never `NEXT_PUBLIC_`.
- Reply-only LINE: `pushCalls: 0`. Quick-reply labels are at most 20 characters, action URIs at most 1000.
- PII is redacted before any AI call or write.
- No commits or pushes unless the owner asks.

## Review Focus

- Database paused or unreachable: a clear error (and a LINE reply), never silent temporary storage.
- AI returns plain text, broken JSON, or nothing: the learner is not blocked.
- Long Thai custom topic: the LINE card link stays within 1000 characters.
- "Next level" pressed twice or after the plan is finished: no crash, no skipped level.
- Lesson with no usable game word: word game hidden, another game available.

## Tasks

- [ ] **1. Supabase storage.** Create `worker/src/supabaseStorage.ts` (`SupabaseStorageAdapter`, `StorageError`) and `worker/supabase-schema.sql`; select it in `createStorageAdapter`. Test: `worker/test/supabaseStorage.test.ts` against an in-memory PostgREST fake: round trips, delete-all, error surfaces, half-set config rejected.
- [ ] **2. Pass/retry.** `auditProofSubmissionAsync` returns `ProofArtifact` with `passed: boolean`; `/api/proof/submit` saves and counts the streak only when passed, and grounds on the stored lesson only when `missionId` matches; `/api/mission/generate` stores the lesson and keeps the chat state. Test: `worker/test/playtest.test.ts`.
- [ ] **3. LINE next level.** Topic picks start at the plan's current level; `action=next_level` continues; failed summaries stay in `awaiting_proof`. Test: same file, full plan in the simulator.
- [ ] **4. Web.** Proof page retry state; roadmap uses server progress only; start button visible at 375x812; two-line titles; `web/src/lib/word-puzzle.ts` `pickPuzzleWord(pairs): { word, hint } | null`.
- [ ] **5. Verify.** Tests, typechecks, web build, then play through in the browser and the LINE simulator.
