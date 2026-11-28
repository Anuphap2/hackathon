import type {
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
  } else if (templateType === 'visual') {
    if (!isValidVisualPreset(obj['[[VISUAL_PRESET]]'])) {
      return null;
    }
    result['[[VISUAL_PRESET]]'] = obj['[[VISUAL_PRESET]]'];
  } else if (templateType === 'read') {
    if (!isValidReadSheet(obj['[[CHEAT_SHEET]]'])) {
      return null;
    }
    result['[[CHEAT_SHEET]]'] = obj['[[CHEAT_SHEET]]'];
  }

  return result;
}

function buildGroundedSynthesisPrompt(
  route: CurriculumRouteResult,
  dossier: ResearchDossier
): string {
  const templateSchemaHint =
    route.templateType === 'matching'
      ? `"[[MATCH_PAIR_1]]": {"id":"p1","term":"...","meaning":"..."},
  "[[MATCH_PAIR_2]]": {"id":"p2","term":"...","meaning":"..."},
  "[[MATCH_PAIR_3]]": {"id":"p3","term":"...","meaning":"..."},
  "[[MATCH_PAIR_4]]": {"id":"p4","term":"...","meaning":"..."},`
      : route.templateType === 'visual'
        ? `"[[VISUAL_PRESET]]": {"presetId":"custom","mode":"slider","leftLabel":"...","rightLabel":"...","paramName":"...","paramUnit":"...","min":1,"max":10,"defaultValue":5,"takeaways":["...","...","..."]},`
        : `"[[CHEAT_SHEET]]": {"line1":"...","line2":"...","line3":"...","example":"..."},`;

  const factsBlock =
    dossier.verifiedFacts.length > 0
      ? `\nVerified Grounded Facts (prioritize these real facts; do not invent contradictory numbers or URLs):\n${dossier.verifiedFacts
          .map((f, idx) => `${idx + 1}. ${f}`)
          .join('\n')}\n`
      : '';

  return `You are SparkStep Agent 2 (Grounded Tag Synthesizer). Fill a Thai+English 3-minute micro-learning mission payload strictly as JSON.
Topic: "${route.topicTitle}"
Subtitle context: "${route.topicSubtitle}"
VARK learning preference: ${route.varkMode}
Template: ${route.templateType}
${factsBlock}
Return ONLY valid JSON matching this exact key structure (keep keys wrapped in [[...]]):
{
  "[[TOPIC_TITLE]]": "concise Thai+English title",
  "[[TOPIC_SUBTITLE]]": "1-sentence practical takeaway",
  "[[ESTIMATED_MIN]]": 3,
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
              'You are SparkStep Agent 2 (Grounded Tag Synthesizer). Output ONLY valid JSON matching the requested [[TAG]] schema.'
          },
          {
            role: 'user',
            content: buildGroundedSynthesisPrompt(route, dossier)
          }
        ],
        reasoning_effort: 'low',
        response_format: { type: 'json_object' },
        max_tokens: 1200,
        temperature: 0.3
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
            parts: [{ text: buildGroundedSynthesisPrompt(route, dossier) }]
          }
        ],
        generationConfig: {
          responseMimeType: 'application/json',
          temperature: 0.3,
          maxOutputTokens: 1024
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
    (s) => s.provider === 'wikipedia' || !s.url.includes('vertexaisearch.cloud.google.com')
  );
  return direct ?? valid[0];
}

/**
 * Agent 2: Grounded Tag Synthesizer
 * Crew Pipeline: Safety Sentinel (done in Agent 1) -> Real-Source Researcher -> Groq/Gemini Synthesizer -> Fallback Cache.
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
      tags = groqTags;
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
      tags = geminiTags;
      usedProvider = 'gemini';
      synthesizerLabel = `gemini:${geminiModel}`;
    }
  }

  if (!tags) {
    tags = getFallbackTags({
      topicId: route.topicId,
      topicTitle: route.topicTitle,
      topicSubtitle: route.topicSubtitle,
      templateType: route.templateType,
      varkMode: route.varkMode
    });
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
