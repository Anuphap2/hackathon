import type {
  AnimationStep,
  AudioScript,
  AudioSegment,
  GameChallenge,
  MatchPair,
  MissionTagPayload,
  MissionTags,
  ReadSheet,
  TemplateType,
  VerifiedSource,
  VisualPreset
} from '@sparkstep/shared';
import type { StorageAdapter } from '../db.js';
import type { WorkerEnv } from '../env.js';
import { getEnvValue } from '../env.js';
import type { CurriculumRouteResult } from './curriculumRouter.js';
import { getFallbackTags } from './fallbackCache.js';
import { researchRealTopic, type ResearchDossier } from './researcher.js';

export interface TagFillerOptions {
  env?: WorkerEnv;
  storage?: StorageAdapter;
  timeoutMs?: number;
  fetchImpl?: typeof fetch;
  forceFallback?: boolean;
}

const DEFAULT_GEMINI_MODEL = 'gemini-flash-lite-latest';
const DEFAULT_GROQ_MODEL = 'openai/gpt-oss-20b';
const DEFAULT_TIMEOUT_MS = 5000;

function isNonEmptyString(val: unknown): val is string {
  return typeof val === 'string' && val.trim().length > 0;
}

function isValidMatchPair(val: unknown): val is MatchPair {
  if (!val || typeof val !== 'object') return false;
  const obj = val as Record<string, unknown>;
  return isNonEmptyString(obj.id) && isNonEmptyString(obj.term) && isNonEmptyString(obj.meaning);
}

function isValidVisualPreset(val: unknown): val is VisualPreset {
  if (!val || typeof val !== 'object') return false;
  const obj = val as Record<string, unknown>;
  return (
    isNonEmptyString(obj.presetId) &&
    (obj.mode === 'comparison' || obj.mode === 'slider') &&
    isNonEmptyString(obj.leftLabel) &&
    isNonEmptyString(obj.rightLabel) &&
    isNonEmptyString(obj.paramName) &&
    isNonEmptyString(obj.paramUnit) &&
    typeof obj.min === 'number' &&
    typeof obj.max === 'number' &&
    typeof obj.defaultValue === 'number' &&
    Array.isArray(obj.takeaways) &&
    obj.takeaways.length === 3 &&
    obj.takeaways.every(isNonEmptyString)
  );
}

function isValidReadSheet(val: unknown): val is ReadSheet {
  if (!val || typeof val !== 'object') return false;
  const obj = val as Record<string, unknown>;
  return (
    isNonEmptyString(obj.line1) &&
    isNonEmptyString(obj.line2) &&
    isNonEmptyString(obj.line3) &&
    isNonEmptyString(obj.example)
  );
}

function validateAnimationSteps(val: unknown): AnimationStep[] | undefined {
  if (!Array.isArray(val) || val.length < 2) return undefined;
  const valid: AnimationStep[] = [];
  for (let i = 0; i < val.length; i += 1) {
    const item = val[i] as Record<string, unknown> | null;
    if (!item || typeof item !== 'object') continue;
    if (
      !isNonEmptyString(item.title) ||
      !isNonEmptyString(item.caption) ||
      !isNonEmptyString(item.leftNode) ||
      !isNonEmptyString(item.actionLabel) ||
      !isNonEmptyString(item.rightNode)
    ) {
      continue;
    }
    valid.push({
      step: typeof item.step === 'number' ? item.step : i + 1,
      title: item.title.trim(),
      caption: item.caption.trim(),
      leftNode: item.leftNode.trim(),
      actionLabel: item.actionLabel.trim(),
      rightNode: item.rightNode.trim(),
      highlightRatio:
        typeof item.highlightRatio === 'number'
          ? Math.min(100, Math.max(0, Math.round(item.highlightRatio)))
          : Math.round(((i + 1) / val.length) * 100),
      badge: isNonEmptyString(item.badge) ? item.badge.trim() : `Step ${i + 1}`
    });
  }
  return valid.length >= 2 ? valid.slice(0, 6) : undefined;
}

function validateGameChallenges(val: unknown): GameChallenge[] | undefined {
  if (!Array.isArray(val) || val.length < 1) return undefined;
  const valid: GameChallenge[] = [];
  for (let i = 0; i < val.length; i += 1) {
    const item = val[i] as Record<string, unknown> | null;
    if (!item || typeof item !== 'object') continue;
    if (
      !isNonEmptyString(item.scenario) ||
      !Array.isArray(item.options) ||
      item.options.length !== 3 ||
      !item.options.every(isNonEmptyString) ||
      !isNonEmptyString(item.explanation)
    ) {
      continue;
    }
    const rawIdx = typeof item.correctIndex === 'number' ? Math.round(item.correctIndex) : 0;
    const correctIndex = rawIdx >= 0 && rawIdx <= 2 ? rawIdx : 0;
    valid.push({
      id: isNonEmptyString(item.id) ? item.id.trim() : `gc_${i + 1}`,
      scenario: item.scenario.trim(),
      options: [item.options[0].trim(), item.options[1].trim(), item.options[2].trim()],
      correctIndex,
      explanation: item.explanation.trim()
    });
  }
  return valid.length >= 1 ? valid.slice(0, 4) : undefined;
}

function validateAudioScript(val: unknown): AudioScript | undefined {
  if (!val || typeof val !== 'object') return undefined;
  const obj = val as Record<string, unknown>;
  if (!isNonEmptyString(obj.intro) || !isNonEmptyString(obj.outro) || !Array.isArray(obj.segments)) {
    return undefined;
  }
  const segments: AudioSegment[] = [];
  for (const seg of obj.segments) {
    if (!seg || typeof seg !== 'object') continue;
    const s = seg as Record<string, unknown>;
    if (!isNonEmptyString(s.text)) continue;
    const speaker: AudioSegment['speaker'] =
      s.speaker === 'เพื่อนคู่เรียน' || s.speaker === 'ผู้เชี่ยวชาญ'
        ? s.speaker
        : segments.length % 2 === 0
          ? 'เพื่อนคู่เรียน'
          : 'ผู้เชี่ยวชาญ';
    segments.push({
      speaker,
      text: s.text.trim(),
      keyWord: isNonEmptyString(s.keyWord) ? s.keyWord.trim() : 'Key Point'
    });
  }
  if (segments.length < 2) return undefined;
  return {
    intro: obj.intro.trim(),
    segments: segments.slice(0, 6),
    outro: obj.outro.trim()
  };
}

function validateSynthesizedTags(
  raw: unknown,
  templateType: TemplateType
): MissionTags | null {
  if (!raw || typeof raw !== 'object') return null;
  const obj = raw as Record<string, unknown>;

  if (
    !isNonEmptyString(obj['[[TOPIC_TITLE]]']) ||
    !isNonEmptyString(obj['[[TOPIC_SUBTITLE]]']) ||
    !isNonEmptyString(obj['[[QUIZ_PROMPT]]']) ||
    !isNonEmptyString(obj['[[CHARACTER_CHEER]]'])
  ) {
    return null;
  }

  const estimatedMin =
    typeof obj['[[ESTIMATED_MIN]]'] === 'number' && obj['[[ESTIMATED_MIN]]'] > 0
      ? Math.min(15, Math.max(1, Math.round(obj['[[ESTIMATED_MIN]]'])))
      : 3;

  const result: MissionTags = {
    '[[TOPIC_TITLE]]': obj['[[TOPIC_TITLE]]'].trim(),
    '[[TOPIC_SUBTITLE]]': obj['[[TOPIC_SUBTITLE]]'].trim(),
    '[[ESTIMATED_MIN]]': estimatedMin,
    '[[QUIZ_PROMPT]]': obj['[[QUIZ_PROMPT]]'].trim(),
    '[[CHARACTER_CHEER]]': obj['[[CHARACTER_CHEER]]'].trim()
  };

  if (isNonEmptyString(obj['[[ELI12_ANALOGY]]'])) {
    result['[[ELI12_ANALOGY]]'] = obj['[[ELI12_ANALOGY]]'].trim();
  }

  const audioScript = validateAudioScript(obj['[[AUDIO_SCRIPT]]']);
  if (audioScript) {
    result['[[AUDIO_SCRIPT]]'] = audioScript;
  }

  if (templateType === 'matching') {
    if (
      !isValidMatchPair(obj['[[MATCH_PAIR_1]]']) ||
      !isValidMatchPair(obj['[[MATCH_PAIR_2]]']) ||
      !isValidMatchPair(obj['[[MATCH_PAIR_3]]']) ||
      !isValidMatchPair(obj['[[MATCH_PAIR_4]]'])
    ) {
      return null;
    }
    result['[[MATCH_PAIR_1]]'] = obj['[[MATCH_PAIR_1]]'];
    result['[[MATCH_PAIR_2]]'] = obj['[[MATCH_PAIR_2]]'];
    result['[[MATCH_PAIR_3]]'] = obj['[[MATCH_PAIR_3]]'];
    result['[[MATCH_PAIR_4]]'] = obj['[[MATCH_PAIR_4]]'];
    const challenges = validateGameChallenges(obj['[[GAME_CHALLENGES]]']);
    if (challenges) {
      result['[[GAME_CHALLENGES]]'] = challenges;
    }
  } else if (templateType === 'visual') {
    if (!isValidVisualPreset(obj['[[VISUAL_PRESET]]'])) {
      return null;
    }
    result['[[VISUAL_PRESET]]'] = obj['[[VISUAL_PRESET]]'];
    const steps = validateAnimationSteps(obj['[[ANIMATION_STEPS]]']);
    if (steps) {
      result['[[ANIMATION_STEPS]]'] = steps;
    }
  } else if (templateType === 'read' || templateType === 'audio') {
    if (!isValidReadSheet(obj['[[CHEAT_SHEET]]'])) {
      return null;
    }
    result['[[CHEAT_SHEET]]'] = obj['[[CHEAT_SHEET]]'];
  }

  return result;
}

function buildSynthesizerPrompt(
  route: CurriculumRouteResult,
  dossier: ResearchDossier
): string {
  const templateSchemaHint =
    route.templateType === 'matching'
      ? `"[[MATCH_PAIR_1]]": {"id":"p1","term":"...","meaning":"..."},
  "[[MATCH_PAIR_2]]": {"id":"p2","term":"...","meaning":"..."},
  "[[MATCH_PAIR_3]]": {"id":"p3","term":"...","meaning":"..."},
  "[[MATCH_PAIR_4]]": {"id":"p4","term":"...","meaning":"..."},
  "[[GAME_CHALLENGES]]": [
    {"id":"gc1","scenario":"fun practical scenario in Thai","options":["opt A","opt B","opt C"],"correctIndex":0,"explanation":"short Thai explanation"},
    {"id":"gc2","scenario":"another scenario","options":["opt A","opt B","opt C"],"correctIndex":1,"explanation":"short Thai explanation"}
  ],`
      : route.templateType === 'visual'
        ? `"[[VISUAL_PRESET]]": {"presetId":"custom","mode":"slider","leftLabel":"...","rightLabel":"...","paramName":"...","paramUnit":"...","min":1,"max":10,"defaultValue":5,"takeaways":["...","...","..."]},
  "[[ANIMATION_STEPS]]": [
    {"step":1,"title":"...","caption":"...","leftNode":"...","actionLabel":"...","rightNode":"...","highlightRatio":25,"badge":"Step 1"},
    {"step":2,"title":"...","caption":"...","leftNode":"...","actionLabel":"...","rightNode":"...","highlightRatio":55,"badge":"Step 2"},
    {"step":3,"title":"...","caption":"...","leftNode":"...","actionLabel":"...","rightNode":"...","highlightRatio":80,"badge":"Step 3"},
    {"step":4,"title":"...","caption":"...","leftNode":"...","actionLabel":"...","rightNode":"...","highlightRatio":100,"badge":"Step 4"}
  ],`
        : `"[[CHEAT_SHEET]]": {"line1":"...","line2":"...","line3":"...","example":"..."},`;

  const factsBlock =
    dossier.verifiedFacts.length > 0
      ? `\nVerified Grounded Facts (prioritize these real facts; do not invent contradictory numbers or URLs):\n${dossier.verifiedFacts
          .map((f, idx) => `${idx + 1}. ${f}`)
          .join('\n')}\n`
      : '';

  return `You are SparkStep Agent 2 (Grounded Tag Synthesizer).
Write in warm, beginner-friendly conversational Thai with relatable everyday analogies — NEVER dry textbook sentences! Make it genuinely fun, concrete, and easy for a complete beginner to grasp in 3 minutes.

Topic: "${route.topicTitle}"
Subtitle context: "${route.topicSubtitle}"
VARK learning preference: ${route.varkMode}
Template: ${route.templateType}
${factsBlock}
Return ONLY valid JSON matching this exact key structure (keep keys wrapped in [[...]]):
{
  "[[TOPIC_TITLE]]": "concise engaging Thai+English title",
  "[[TOPIC_SUBTITLE]]": "1-sentence practical takeaway",
  "[[ESTIMATED_MIN]]": 3,
  "[[ELI12_ANALOGY]]": "fun everyday analogy in Thai explaining the core idea in 10 seconds",
  "[[AUDIO_SCRIPT]]": {
    "intro": "friendly 1-sentence Thai podcast intro",
    "segments": [
      {"speaker":"เพื่อนคู่เรียน","text":"curious beginner question in spoken Thai","keyWord":"2-4 word keyword"},
      {"speaker":"ผู้เชี่ยวชาญ","text":"clear relatable answer using everyday analogy","keyWord":"2-4 word keyword"},
      {"speaker":"เพื่อนคู่เรียน","text":"aha follow-up question","keyWord":"2-4 word keyword"},
      {"speaker":"ผู้เชี่ยวชาญ","text":"concrete actionable takeaway","keyWord":"2-4 word keyword"}
    ],
    "outro": "warm 1-sentence invitation to submit 1-line summary"
  },
  ${templateSchemaHint}
  "[[QUIZ_PROMPT]]": "1-line Thai reflection prompt for the user",
  "[[CHARACTER_CHEER]]": "short supportive Thai cheer from learning buddy"
}`;
}

function parseJsonResponse(rawText: string, templateType: TemplateType): MissionTags | null {
  try {
    const cleaned = rawText
      .replace(/^```json\s*/i, '')
      .replace(/```$/i, '')
      .trim();
    const parsed = JSON.parse(cleaned) as unknown;
    return validateSynthesizedTags(parsed, templateType);
  } catch {
    return null;
  }
}

async function tryGroqSynthesize(
  route: CurriculumRouteResult,
  dossier: ResearchDossier,
  apiKey: string,
  model: string,
  timeoutMs: number,
  fetchImpl: typeof fetch
): Promise<MissionTags | null> {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);

  try {
    const response = await fetchImpl('https://api.groq.com/openai/v1/chat/completions', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${apiKey}`
      },
      signal: controller.signal,
      body: JSON.stringify({
        model,
        messages: [
          {
            role: 'system',
            content:
              'You are SparkStep Agent 2 (Grounded Tag Synthesizer). Output ONLY valid JSON matching the requested [[TAG]] schema in warm, engaging conversational Thai.'
          },
          {
            role: 'user',
            content: buildSynthesizerPrompt(route, dossier)
          }
        ],
        reasoning_effort: 'low',
        response_format: { type: 'json_object' },
        max_tokens: 2200,
        temperature: 0.35
      })
    });

    if (!response.ok) return null;
    const data = (await response.json()) as {
      choices?: Array<{ message?: { content?: string } }>;
    };
    const rawText = data.choices?.[0]?.message?.content;
    if (!rawText) return null;
    return parseJsonResponse(rawText, route.templateType);
  } catch {
    return null;
  } finally {
    clearTimeout(timer);
  }
}

async function tryGeminiSynthesize(
  route: CurriculumRouteResult,
  dossier: ResearchDossier,
  apiKey: string,
  model: string,
  timeoutMs: number,
  fetchImpl: typeof fetch
): Promise<MissionTags | null> {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);

  try {
    const endpoint = `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(
      model
    )}:generateContent?key=${encodeURIComponent(apiKey)}`;

    const response = await fetchImpl(endpoint, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      signal: controller.signal,
      body: JSON.stringify({
        contents: [
          {
            role: 'user',
            parts: [{ text: buildSynthesizerPrompt(route, dossier) }]
          }
        ],
        generationConfig: {
          responseMimeType: 'application/json',
          temperature: 0.35,
          maxOutputTokens: 2200
        }
      })
    });

    if (!response.ok) return null;

    const data = (await response.json()) as {
      candidates?: Array<{
        content?: { parts?: Array<{ text?: string }> };
      }>;
    };
    const rawText = data.candidates?.[0]?.content?.parts?.[0]?.text;
    if (!rawText) return null;
    return parseJsonResponse(rawText, route.templateType);
  } catch {
    return null;
  } finally {
    clearTimeout(timer);
  }
}

function pickPrimarySource(sources: VerifiedSource[]): VerifiedSource | undefined {
  const valid = sources.filter(
    (s) => s.url.startsWith('https://') && s.url.length <= 900
  );
  if (valid.length === 0) return undefined;
  const direct = valid.find(
    (s) =>
      s.provider === 'openalex' ||
      s.provider === 'university_oer' ||
      !s.url.includes('vertexaisearch.cloud.google.com')
  );
  return direct ?? valid[0];
}

function backfillRichOptionalTags(
  synthesized: MissionTags,
  fallback: MissionTags,
  templateType: TemplateType
): MissionTags {
  const merged: MissionTags = { ...synthesized };
  if (!merged['[[ELI12_ANALOGY]]'] && fallback['[[ELI12_ANALOGY]]']) {
    merged['[[ELI12_ANALOGY]]'] = fallback['[[ELI12_ANALOGY]]'];
  }
  if (!merged['[[AUDIO_SCRIPT]]'] && fallback['[[AUDIO_SCRIPT]]']) {
    merged['[[AUDIO_SCRIPT]]'] = fallback['[[AUDIO_SCRIPT]]'];
  }
  if (templateType === 'matching' && !merged['[[GAME_CHALLENGES]]'] && fallback['[[GAME_CHALLENGES]]']) {
    merged['[[GAME_CHALLENGES]]'] = fallback['[[GAME_CHALLENGES]]'];
  }
  if (templateType === 'visual' && !merged['[[ANIMATION_STEPS]]'] && fallback['[[ANIMATION_STEPS]]']) {
    merged['[[ANIMATION_STEPS]]'] = fallback['[[ANIMATION_STEPS]]'];
  }
  return merged;
}

/**
 * Agent 2: Grounded Tag Synthesizer
 * Crew Pipeline: Safety Sentinel -> Real-Source Researcher -> Groq/Gemini Synthesizer -> Fallback Cache.
 */
export async function fillMissionTags(
  route: CurriculumRouteResult,
  options: TagFillerOptions = {}
): Promise<MissionTagPayload> {
  const missionId = `m_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 7)}`;
  const cacheKey = `${route.topicId}:${route.templateType}:${route.varkMode}`;

  if (options.storage && !options.forceFallback) {
    const cached = await options.storage.getCachedMission(cacheKey);
    if (cached) {
      return {
        ...cached,
        missionId
      };
    }
  }

  const groqKey = options.forceFallback ? undefined : getEnvValue(options.env, 'GROQ_API_KEY');
  const groqModel = getEnvValue(options.env, 'GROQ_MODEL') || DEFAULT_GROQ_MODEL;
  const geminiKey = options.forceFallback ? undefined : getEnvValue(options.env, 'GEMINI_API_KEY');
  const geminiModel = getEnvValue(options.env, 'GEMINI_MODEL') || DEFAULT_GEMINI_MODEL;
  const timeoutMs = options.timeoutMs ?? DEFAULT_TIMEOUT_MS;
  const fetchImpl = options.fetchImpl ?? fetch;

  let dossier: ResearchDossier = {
    verifiedFacts: [],
    sources: [],
    traceLabel: 'skipped'
  };

  if (!options.forceFallback && (groqKey || geminiKey)) {
    dossier = await researchRealTopic(route, {
      env: options.env,
      fetchImpl,
      timeoutMs: options.timeoutMs
    });
  }

  const fallbackTags = getFallbackTags({
    topicId: route.topicId,
    topicTitle: route.topicTitle,
    topicSubtitle: route.topicSubtitle,
    templateType: route.templateType,
    varkMode: route.varkMode
  });

  let tags: MissionTags | null = null;
  let usedProvider: 'groq' | 'gemini' | 'fallback_cache' = 'fallback_cache';
  let synthesizerLabel = 'fallback_cache';

  if (groqKey) {
    const groqTags = await tryGroqSynthesize(
      route,
      dossier,
      groqKey,
      groqModel,
      timeoutMs,
      fetchImpl
    );
    if (groqTags) {
      tags = backfillRichOptionalTags(groqTags, fallbackTags, route.templateType);
      usedProvider = 'groq';
      synthesizerLabel = `groq:${groqModel}`;
    }
  }

  if (!tags && geminiKey) {
    const geminiTags = await tryGeminiSynthesize(
      route,
      dossier,
      geminiKey,
      geminiModel,
      timeoutMs,
      fetchImpl
    );
    if (geminiTags) {
      tags = backfillRichOptionalTags(geminiTags, fallbackTags, route.templateType);
      usedProvider = 'gemini';
      synthesizerLabel = `gemini:${geminiModel}`;
    }
  }

  if (!tags) {
    tags = fallbackTags;
    usedProvider = 'fallback_cache';
    synthesizerLabel = 'fallback_cache';
  }

  const primarySource = pickPrimarySource(dossier.sources);
  if (primarySource) {
    tags['[[SOURCE_TITLE]]'] = primarySource.title;
    tags['[[SOURCE_URL]]'] = primarySource.url;
  }

  const finalSource: MissionTagPayload['source'] =
    dossier.sources.length > 0 && usedProvider !== 'fallback_cache'
      ? 'crew_grounded'
      : usedProvider;

  const crewTrace = [
    'Agent 0: Safety Sentinel (Pass)',
    `Agent 1: Researcher (${dossier.traceLabel})`,
    `Agent 2: Synthesizer (${synthesizerLabel})`
  ];

  const payload: MissionTagPayload = {
    missionId,
    topicId: route.topicId,
    templateType: route.templateType,
    route: route.route,
    varkMode: route.varkMode,
    source: finalSource,
    safetyPassed: true,
    ...(dossier.sources.length > 0 ? { sources: dossier.sources } : {}),
    crewTrace,
    tags
  };

  if (options.storage) {
    await options.storage.saveCachedMission(cacheKey, payload);
  }

  return payload;
}
