# HANDOFF: OpenRouter text generation (Hermes -> Antigravity)

From: Hermes (Claude Code) | To: Antigravity | Date: 2026-11-29 | Repo: `E:\Code_projects\hackathon`

## Branch and rules (read first)

- Work ONLY on branch `feat/openrouter-textgen` (last commit `055a203`). Never commit to or push `main`.
- Do NOT push. Commit locally with clear messages; Hermes will verify and push.
- Never print, log, or commit the OpenRouter key. It lives only in `.env` (gitignored). Do not edit `.env` except `OPENROUTER_*` non-secret values if truly needed.
- FREE MODELS ONLY. The user said explicitly: never use a paid model. Model in use: `nvidia/nemotron-3.5-super-vl:free` (price 0, verified on `https://openrouter.ai/api/v1/models`). Keep the free-only guard in `worker/src/agents/chatProvider.ts` (`pickOpenRouterModel`).
- Scope = TEXT GENERATION only: Agent 2 (mission synthesis + critic, `worker/src/agents/tagFiller.ts`) and Agent 3 (proof feedback, `worker/src/agents/proofAuditor.ts`). Do not touch the researcher (Gemini `google_search`), TTS, or the web app.
- Reply language to the user: Thai.

## What is already done

| Piece | State |
|---|---|
| `worker/src/agents/chatProvider.ts` | `resolveChatProvider(env)`: OPENROUTER_API_KEY > GROQ_API_KEY > null. Free-only guard, `chatHeaders`, `chatTimeoutMs` (OpenRouter default 35000 ms, `OPENROUTER_TIMEOUT_MS`), `chatMaxTokens` (min(3x, 6000)). |
| Agent 3 (`proofAuditor.ts`) | Uses the provider. Live test OK: full Thai reply in ~3-4 s, cost 0. |
| Agent 2 (`tagFiller.ts`) | Uses the provider; label `openrouter:<model>` in `crewTrace`. Reasoning OFF for OpenRouter (`reasoning: { effort: 'none' }`) because the model burned all tokens thinking and returned empty content. `[agent2] ...` console.warn on HTTP error / empty / invalid JSON / abort. |
| Tests | `worker/test/chatProvider.test.ts` (provider priority, free guard, headers, PII redaction). `cd worker && npm test` -> 22/22 pass. |
| Live result, mode R (read) | 2/2 success, `crew_grounded`, synthesis ~14 s, total 18-23 s, cost 0. |

## Open problems to fix

1. **Modes V / A / K fail validation.** Dev log: `[agent2] openrouter:nvidia/nemotron-3.5-super-vl:free returned JSON that failed validation` (seen for personal-finance / V). `validateSynthesizedTags(raw, templateType)` in `tagFiller.ts` requires `[[TOPIC_TITLE]]`, `[[TOPIC_SUBTITLE]]`, `[[QUIZ_PROMPT]]`, `[[CHARACTER_CHEER]]` plus template-specific tags (read the rest of that function: visual needs animation steps, audio needs `[[AUDIO_SCRIPT]]`, matching needs pairs/challenges). Find exactly which keys the model omits or mis-shapes per template, then either:
   - tighten the prompt for OpenRouter (explicit JSON skeleton with every required key for that template), and/or
   - make validation tolerant where safe: keep the model's valid fields and backfill only the missing template-specific ones from `getFallbackTags(...)` (there is already `backfillRichOptionalTags`). Do not weaken the 4 core required fields.
2. **30 s proxy ceiling.** The web app proxies `/api/*` to the worker; the Next proxy hangs up at ~30 s (`Failed to proxy ... socket hang up`, user sees HTTP 500). Total mission time = research (Gemini google_search + OpenAlex) + synthesis (+ critic). Make the whole `fillMissionTags` finish under ~25 s: e.g. cap the OpenRouter synthesis budget by the time left (deadline-based) and fall straight to Gemini/cache when short; skip the critic pass for OpenRouter if time is short.
3. (Nice to have) Add tests with mocked fetch for: OpenRouter JSON missing a template tag -> backfilled mission still uses `openrouter:` label; deadline exceeded -> falls back without throwing.

## How to verify (do all, paste numbers in your reply)

```bash
cd E:/Code_projects/hackathon/worker
npx tsc -p tsconfig.json --noEmit        # 0 errors
npm test                                 # all pass
```

Live check (free model, cost 0). Dev server is usually running (`npm run dev` at repo root: web :3000, worker :8787). Hit the worker directly so the 30 s proxy is not in the way, then through the web proxy:

```bash
# for each mode R, V, A, K with a topic not used before (cache returns instantly)
POST http://127.0.0.1:8787/api/onboarding     {"userHash":"u_demo_ag_<rand>","varkMode":"<M>","consentCore":true,"consentAi":true}
POST http://127.0.0.1:8787/api/mission/generate {"userHash":"u_demo_ag_<rand>","topicId":"<topic>","varkMode":"<M>"}
#   check: HTTP 200, crewTrace has "Agent 2: Synthesizer (openrouter:nvidia/nemotron-3.5-super-vl:free)", total ms
# repeat once through http://localhost:3000/api/... -> must be 200 and < 30 s
DELETE http://127.0.0.1:8787/api/user?userHash=...   # clean up test users
```

Topics: `ai-prompting`, `personal-finance`, `git-branching`, `ui-visual-hierarchy`.

Target: all 4 modes produce an `openrouter:` mission (or a graceful Gemini/cache fallback) with HTTP 200, every request < 30 s through the web proxy, tests green.

## Reply format

Short Thai summary + a table: mode | topic | HTTP | ms (worker) | ms (web) | synthesizer label. List files changed and commit hashes. Say clearly anything you could not verify.
