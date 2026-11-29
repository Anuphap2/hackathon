import {
  EPISODE_FORMAT_META,
  type AnimationStep,
  type AudioScript,
  type AudioSegment,
  type DiagramEdge,
  type DiagramNode,
  type EpisodeFormat,
  type ExperienceBeat,
  type ExperienceBeatPhase,
  type GameChallenge,
  type MatchPair,
  type MissionTagPayload,
  type MissionTags,
  type NextCuriosityBlock,
  type NextCuriosityPath,
  type ReadSheet,
  type TemplateType,
  type VerifiedSource,
  type VisualDiagram,
  type VisualPreset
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

const DEFAULT_GEMINI_MODEL = 'gemini-3.5-flash-lite';
const DEFAULT_GROQ_MODEL = 'openai/gpt-oss-20b';
const DEFAULT_TIMEOUT_MS = 12000;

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

function validateEpisodeFormat(val: unknown): EpisodeFormat | undefined {
  if (val === 'what-if' || val === 'solve-it' || val === 'mind-trick' || val === 'build-idea') {
    return val;
  }
  return undefined;
}

function validateExperienceBeats(val: unknown): ExperienceBeat[] | undefined {
  if (!Array.isArray(val) || val.length < 2) return undefined;
  const validPhases: ExperienceBeatPhase[] = ['hook', 'explore', 'challenge', 'spark'];
  const defaultWindows = ['0:00–0:20', '0:20–1:40', '1:40–2:30', '2:30–3:00'];
  const valid: ExperienceBeat[] = [];
  for (let i = 0; i < Math.min(4, val.length); i += 1) {
    const item = val[i] as Record<string, unknown> | null;
    if (!item || typeof item !== 'object') continue;
    if (!isNonEmptyString(item.title) || !isNonEmptyString(item.prompt)) continue;
    const phase = validPhases.includes(item.phase as ExperienceBeatPhase)
      ? (item.phase as ExperienceBeatPhase)
      : validPhases[i] ?? 'spark';
    valid.push({
      phase,
      timeWindow: isNonEmptyString(item.timeWindow) ? item.timeWindow.trim() : defaultWindows[i] ?? '0:00–3:00',
      title: item.title.trim(),
      prompt: item.prompt.trim()
    });
  }
  return valid.length === 4 ? valid : undefined;
}

function validateNextCuriosity(val: unknown): NextCuriosityBlock | undefined {
  if (!val || typeof val !== 'object') return undefined;
  const obj = val as Record<string, unknown>;
  if (!isNonEmptyString(obj.discoverySummary) || !isNonEmptyString(obj.teasingQuestion)) {
    return undefined;
  }
  const paths: NextCuriosityPath[] = [];
  if (Array.isArray(obj.paths)) {
    for (const rawPath of obj.paths.slice(0, 3)) {
      if (!rawPath || typeof rawPath !== 'object') continue;
      const p = rawPath as Record<string, unknown>;
      if (!isNonEmptyString(p.title) || !isNonEmptyString(p.question)) continue;
      paths.push({
        title: p.title.trim(),
        question: p.question.trim(),
        searchQuery: isNonEmptyString(p.searchQuery) ? p.searchQuery.trim() : p.title.trim(),
        ...(isNonEmptyString(p.url) && p.url.startsWith('https://') ? { url: p.url.trim() } : {})
      });
    }
  }
  if (paths.length === 0) return undefined;
  return {
    discoverySummary: obj.discoverySummary.trim(),
    teasingQuestion: obj.teasingQuestion.trim(),
    paths
  };
}

function validateVisualDiagram(val: unknown): VisualDiagram | undefined {
  if (!val || typeof val !== 'object') return undefined;
  const obj = val as Record<string, unknown>;
  if (!isNonEmptyString(obj.title) || !Array.isArray(obj.nodes) || obj.nodes.length < 3) {
    return undefined;
  }
  const validRoles: DiagramNode['role'][] = ['trigger', 'process', 'core', 'outcome'];
  const nodes: DiagramNode[] = [];
  for (let i = 0; i < Math.min(5, obj.nodes.length); i += 1) {
    const n = obj.nodes[i] as Record<string, unknown> | null;
    if (!n || typeof n !== 'object') continue;
    if (!isNonEmptyString(n.label) || !isNonEmptyString(n.detail)) continue;
    const role = validRoles.includes(n.role as DiagramNode['role'])
      ? (n.role as DiagramNode['role'])
      : validRoles[Math.min(i, validRoles.length - 1)] ?? 'process';
    nodes.push({
      id: isNonEmptyString(n.id) ? n.id.trim() : `n${i + 1}`,
      label: n.label.trim(),
      role,
      detail: n.detail.trim()
    });
  }
  if (nodes.length < 3) return undefined;

  const nodeIds = new Set(nodes.map((n) => n.id));
  const edges: DiagramEdge[] = [];
  if (Array.isArray(obj.edges)) {
    for (const rawEdge of obj.edges.slice(0, 6)) {
      if (!rawEdge || typeof rawEdge !== 'object') continue;
      const e = rawEdge as Record<string, unknown>;
      if (!isNonEmptyString(e.from) || !isNonEmptyString(e.to)) continue;
      if (!nodeIds.has(e.from.trim()) || !nodeIds.has(e.to.trim())) continue;
      edges.push({
        from: e.from.trim(),
        to: e.to.trim(),
        ...(isNonEmptyString(e.label) ? { label: e.label.trim() } : {})
      });
    }
  }
  if (edges.length === 0) {
    for (let i = 0; i < nodes.length - 1; i += 1) {
      edges.push({ from: nodes[i].id, to: nodes[i + 1].id });
    }
  }

  const diagramType: VisualDiagram['diagramType'] =
    obj.diagramType === 'hub' || obj.diagramType === 'cause-effect' || obj.diagramType === 'flow'
      ? obj.diagramType
      : 'flow';

  return {
    diagramType,
    title: obj.title.trim(),
    ...(isNonEmptyString(obj.centerLabel) ? { centerLabel: obj.centerLabel.trim() } : {}),
    nodes,
    edges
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

  const episodeFormat = validateEpisodeFormat(obj['[[EPISODE_FORMAT]]']);
  if (episodeFormat) {
    result['[[EPISODE_FORMAT]]'] = episodeFormat;
  }
  if (isNonEmptyString(obj['[[HOOK_QUESTION]]'])) {
    result['[[HOOK_QUESTION]]'] = obj['[[HOOK_QUESTION]]'].trim();
  }
  const experienceBeats = validateExperienceBeats(obj['[[EXPERIENCE_BEATS]]']);
  if (experienceBeats) {
    result['[[EXPERIENCE_BEATS]]'] = experienceBeats;
  }
  const nextCuriosity = validateNextCuriosity(obj['[[NEXT_CURIOSITY]]']);
  if (nextCuriosity) {
    result['[[NEXT_CURIOSITY]]'] = nextCuriosity;
  }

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
    const diagram = validateVisualDiagram(obj['[[VISUAL_DIAGRAM]]']);
    if (diagram) {
      result['[[VISUAL_DIAGRAM]]'] = diagram;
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
  "[[VISUAL_DIAGRAM]]": {
    "diagramType": "flow",
    "title": "concise Thai diagram title",
    "centerLabel": "short central concept (optional for hub)",
    "nodes": [
      {"id":"n1","label":"short 2-5 word Thai label","role":"trigger","detail":"1-sentence clear explanation"},
      {"id":"n2","label":"short 2-5 word Thai label","role":"core","detail":"1-sentence clear explanation"},
      {"id":"n3","label":"short 2-5 word Thai label","role":"process","detail":"1-sentence clear explanation"},
      {"id":"n4","label":"short 2-5 word Thai label","role":"outcome","detail":"1-sentence clear explanation"}
    ],
    "edges": [
      {"from":"n1","to":"n2","label":"short verb"},
      {"from":"n2","to":"n3","label":"short verb"},
      {"from":"n3","to":"n4","label":"short verb"}
    ]
  },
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

  const formatMeta = EPISODE_FORMAT_META[route.episodeFormat];

  const levelGuidanceMap: Record<number, string> = {
    1: 'Level 1 (Foundation & Intuition): Introduce core concepts, key terms, and an easy mental model for beginners.',
    2: 'Level 2 (Mechanism & Real Calculation/Setup): Build directly on Level 1 WITHOUT repeating basic definitions. Explain how components interact, real numbers/trade-offs, or step-by-step execution.',
    3: 'Level 3 (Applied Practice & Edge Cases): Assume Levels 1-2 are already mastered. Focus on realistic problem-solving, common pitfalls, troubleshooting, and edge cases.',
    4: 'Level 4 (Synthesis, System & Transfer): Integrate Levels 1-3 into a sustainable personal system, weekly review habit, or advanced real-world transfer.'
  };

  const roadmapBlock = route.roadmapStep
    ? `\nTiered Roadmap Progression Context (CRITICAL — NEVER repeat previous levels!):
- Current Level: Step ${route.roadmapStep} of 4 — ${levelGuidanceMap[route.roadmapStep] ?? levelGuidanceMap[4]}
- Overarching Topic: "${route.roadmapTopicTitle ?? route.topicTitle}"
- Step Focus Title: "${route.roadmapStepTitle ?? route.topicTitle}"
- Step Goal: "${route.roadmapStepGoal ?? route.topicSubtitle}"
${
  route.previousSteps && route.previousSteps.length > 0
    ? `- Previously Completed Steps (DO NOT repeat these intros, terms, or examples):\n${route.previousSteps
        .map((s) => `  * Step ${s.step}: ${s.title} (${s.goal})`)
        .join('\n')}`
    : ''
}\n`
    : '';

  return `You are 1st-ep Agent 2 (Experience Director & Curiosity Synthesizer).
1st-ep is a 3-Minute Curiosity Starter — NOT a dry textbook or grindy quiz app. Your goal is to spark an "Aha!" moment in 180 seconds and leave the user eager to keep exploring on their own.
Write in warm, sharp, beginner-friendly spoken Thai — NEVER dry textbook sentences or stiff translated English!

Pedagogical & Experience Director Rules:
1. Episode Format is "${route.episodeFormat}" (${formatMeta.label} — ${formatMeta.tagline}).
2. "[[HOOK_QUESTION]]": A thumb-stopping, unexpected 1-sentence question in Thai (0:00-0:20 Hook).
3. "[[EXPERIENCE_BEATS]]": Exactly 4 beats pacing the 3-minute arc (hook 0:00–0:20, explore 0:20–1:40, challenge 1:40–2:30, spark 2:30–3:00).
4. "[[ELI12_ANALOGY]]": Must be a vivid, concrete everyday Thai analogy (at least 40 chars — e.g. ordering coffee, cooking, riding BTS) that makes the core idea click in 10 seconds.
5. "[[AUDIO_SCRIPT]]": Natural 2-person podcast banter between เพื่อนคู่เรียน (curious friend) and ผู้เชี่ยวชาญ (friendly mentor). Use spoken Thai particles naturally, NO stiff bullet-point reading.
6. Scenarios / Examples & STRICT QUIZ ALIGNMENT: Every question in "[[GAME_CHALLENGES]]", "[[MATCH_PAIR_1..4]]", "[[EXPERIENCE_BEATS]]", and "[[QUIZ_PROMPT]]" MUST directly test the concrete concepts, facts, and techniques actually taught in THIS specific lesson (matching "[[CHEAT_SHEET]]" / "[[VISUAL_PRESET]]" / "[[AUDIO_SCRIPT]]"). NEVER write generic meta-questions about "how to study in 3 minutes" or unrelated sub-topics. If the topic specifies a Level or sub-step (e.g. "Lv.2 ..."), teach ONLY that specific sub-step deeply instead of repeating a generic overview of the parent topic.
7. "[[NEXT_CURIOSITY]]": After finishing, summarize the 1 key insight discovered, ask 1 teasing follow-up question ("แต่รู้ไหมว่า..."), and suggest 3 concrete self-study curiosity paths with searchQuery.
8. Ground every factual claim in the Verified Grounded Facts below when provided; never invent fake statistics or URLs.
${roadmapBlock}
Topic: "${route.topicTitle}"
Subtitle context: "${route.topicSubtitle}"
Episode Format: ${route.episodeFormat} (${formatMeta.label})
VARK learning preference: ${route.varkMode}
Template: ${route.templateType}
${factsBlock}
Return ONLY valid JSON matching this exact key structure (keep keys wrapped in [[...]]):
{
  "[[TOPIC_TITLE]]": "concise engaging Thai+English title",
  "[[TOPIC_SUBTITLE]]": "1-sentence practical takeaway",
  "[[ESTIMATED_MIN]]": 3,
  "[[EPISODE_FORMAT]]": "${route.episodeFormat}",
  "[[HOOK_QUESTION]]": "1 unexpected hook question that stops scrolling in Thai",
  "[[EXPERIENCE_BEATS]]": [
    {"phase":"hook","timeWindow":"0:00–0:20","title":"...","prompt":"..."},
    {"phase":"explore","timeWindow":"0:20–1:40","title":"...","prompt":"..."},
    {"phase":"challenge","timeWindow":"1:40–2:30","title":"...","prompt":"..."},
    {"phase":"spark","timeWindow":"2:30–3:00","title":"...","prompt":"..."}
  ],
  "[[ELI12_ANALOGY]]": "fun everyday analogy in Thai explaining the core idea in 10 seconds",
  "[[AUDIO_SCRIPT]]": {
    "intro": "friendly 1-sentence Thai podcast intro",
    "segments": [
      {"speaker":"เพื่อนคู่เรียน","text":"curious beginner question in spoken Thai","keyWord":"2-4 word keyword"},
      {"speaker":"ผู้เชี่ยวชาญ","text":"clear relatable answer using everyday analogy","keyWord":"2-4 word keyword"},
      {"speaker":"เพื่อนคู่เรียน","text":"aha follow-up question","keyWord":"2-4 word keyword"},
      {"speaker":"ผู้เชี่ยวชาญ","text":"concrete actionable takeaway","keyWord":"2-4 word keyword"}
    ],
    "outro": "warm 1-sentence invitation to share what sparked their curiosity"
  },
  ${templateSchemaHint}
  "[[QUIZ_PROMPT]]": "1-line Thai reflection or curiosity prompt for the user",
  "[[CHARACTER_CHEER]]": "short supportive Thai cheer from learning buddy",
  "[[NEXT_CURIOSITY]]": {
    "discoverySummary": "what the learner just discovered in 1 sentence",
    "teasingQuestion": "unanswered curiosity question starting with แต่รู้ไหมว่า...",
    "paths": [
      {"title":"short Thai curiosity path 1","question":"why/how question","searchQuery":"concise search query"},
      {"title":"short Thai curiosity path 2","question":"why/how question","searchQuery":"concise search query"},
      {"title":"short Thai curiosity path 3","question":"why/how question","searchQuery":"concise search query"}
    ]
  }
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
              'You are 1st-ep Agent 2 (Grounded Tag Synthesizer). Output ONLY valid JSON matching the requested [[TAG]] schema in warm, engaging conversational Thai.'
          },
          {
            role: 'user',
            content: buildSynthesizerPrompt(route, dossier)
          }
        ],
        reasoning_effort: 'medium',
        response_format: { type: 'json_object' },
        max_tokens: 2400,
        temperature: 0.45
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

function isUntrustedPrimarySource(source: VerifiedSource): boolean {
  if (source.provider === 'wikipedia') return true;
  return /wikipedia\.org|wikimedia\.org|wikidata\.org|wikihow\.com|fandom\.com|pantip\.com|quora\.com|reddit\.com|\bwikipedia\b|วิกิพีเดีย/i.test(
    `${source.url} ${source.title}`
  );
}

function pickPrimarySource(sources: VerifiedSource[]): VerifiedSource | undefined {
  const valid = sources.filter(
    (s) =>
      s.url.startsWith('https://') &&
      s.url.length <= 900 &&
      !isUntrustedPrimarySource(s)
  );
  if (valid.length === 0) return undefined;

  // Always prioritize Google Search grounding sources first (university OER -> authoritative/web google_search),
  // then peer-reviewed OpenAlex papers, then curated sources.
  return (
    valid.find((s) => s.provider === 'university_oer') ??
    valid.find((s) => s.provider === 'google_search') ??
    valid.find((s) => s.provider === 'openalex') ??
    valid[0]
  );
}

export interface QualityCritique {
  score: number;
  issues: string[];
}

export function evaluateTagsQuality(tags: MissionTags, templateType: TemplateType): QualityCritique {
  let score = 100;
  const issues: string[] = [];

  const analogy = tags['[[ELI12_ANALOGY]]']?.trim() ?? '';
  if (analogy.length < 30) {
    score -= 25;
    issues.push('[[ELI12_ANALOGY]] is too short; add a vivid everyday Thai analogy.');
  }

  const audio = tags['[[AUDIO_SCRIPT]]'];
  if (!audio || audio.segments.length < 3 || audio.segments.some((s) => s.text.trim().length < 15)) {
    score -= 20;
    issues.push('[[AUDIO_SCRIPT]] segments are too short; expand into natural 2-speaker Thai dialogue.');
  }

  if (templateType === 'matching') {
    const challenges = tags['[[GAME_CHALLENGES]]'] ?? [];
    const hasDuplicateOptions = challenges.some(
      (c) => new Set(c.options.map((o) => o.trim().toLowerCase())).size < 3
    );
    if (challenges.length < 2 || hasDuplicateOptions) {
      score -= 25;
      issues.push('[[GAME_CHALLENGES]] needs 2 distinct scenarios with 3 unique, plausible options each.');
    }
  } else if (templateType === 'read') {
    const sheet = tags['[[CHEAT_SHEET]]'];
    if (!sheet || sheet.example.trim().length < 20) {
      score -= 20;
      issues.push('[[CHEAT_SHEET]].example is too brief; provide a concrete real-world example.');
    }
  } else if (templateType === 'visual') {
    const steps = tags['[[ANIMATION_STEPS]]'] ?? [];
    if (steps.length < 3 || steps.some((s) => s.caption.trim().length < 15)) {
      score -= 20;
      issues.push('[[ANIMATION_STEPS]] captions are too brief; clarify what changes at each step.');
    }
  }

  return { score: Math.max(0, score), issues };
}

async function refineTagsWithCritic(params: {
  draft: MissionTags;
  issues: string[];
  route: CurriculumRouteResult;
  provider: 'groq' | 'gemini';
  apiKey: string;
  model: string;
  timeoutMs: number;
  fetchImpl: typeof fetch;
}): Promise<MissionTags | null> {
  const prompt = `You are 1st-ep Agent 2.5 (Quality Critic & Refiner).
Improve this draft JSON for "${params.route.topicTitle}" to fix these exact issues:
${params.issues.map((i, idx) => `${idx + 1}. ${i}`).join('\n')}

Keep the exact [[TAG]] JSON structure and return ONLY valid JSON:
${JSON.stringify(params.draft)}`;

  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), params.timeoutMs);
  try {
    if (params.provider === 'groq') {
      const res = await params.fetchImpl('https://api.groq.com/openai/v1/chat/completions', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${params.apiKey}`
        },
        signal: controller.signal,
        body: JSON.stringify({
          model: params.model,
          messages: [
            { role: 'system', content: 'Return ONLY improved valid JSON matching the exact [[TAG]] schema.' },
            { role: 'user', content: prompt }
          ],
          response_format: { type: 'json_object' },
          max_tokens: 2400,
          temperature: 0.35
        })
      });
      if (!res.ok) return null;
      const data = (await res.json()) as { choices?: Array<{ message?: { content?: string } }> };
      const raw = data.choices?.[0]?.message?.content;
      return raw ? parseJsonResponse(raw, params.route.templateType) : null;
    }

    const endpoint = `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(
      params.model
    )}:generateContent?key=${encodeURIComponent(params.apiKey)}`;
    const res = await params.fetchImpl(endpoint, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      signal: controller.signal,
      body: JSON.stringify({
        contents: [{ role: 'user', parts: [{ text: prompt }] }],
        generationConfig: {
          responseMimeType: 'application/json',
          temperature: 0.35,
          maxOutputTokens: 2400
        }
      })
    });
    if (!res.ok) return null;
    const data = (await res.json()) as {
      candidates?: Array<{ content?: { parts?: Array<{ text?: string }> } }>;
    };
    const raw = data.candidates?.[0]?.content?.parts?.[0]?.text;
    return raw ? parseJsonResponse(raw, params.route.templateType) : null;
  } catch {
    return null;
  } finally {
    clearTimeout(timer);
  }
}

function backfillRichOptionalTags(
  synthesized: MissionTags,
  fallback: MissionTags,
  templateType: TemplateType,
  episodeFormat: EpisodeFormat
): MissionTags {
  const merged: MissionTags = { ...synthesized };
  if (!merged['[[EPISODE_FORMAT]]']) {
    merged['[[EPISODE_FORMAT]]'] = fallback['[[EPISODE_FORMAT]]'] ?? episodeFormat;
  }
  if (!merged['[[HOOK_QUESTION]]'] && fallback['[[HOOK_QUESTION]]']) {
    merged['[[HOOK_QUESTION]]'] = fallback['[[HOOK_QUESTION]]'];
  }
  if (!merged['[[EXPERIENCE_BEATS]]'] && fallback['[[EXPERIENCE_BEATS]]']) {
    merged['[[EXPERIENCE_BEATS]]'] = fallback['[[EXPERIENCE_BEATS]]'];
  }
  if (!merged['[[NEXT_CURIOSITY]]'] && fallback['[[NEXT_CURIOSITY]]']) {
    merged['[[NEXT_CURIOSITY]]'] = fallback['[[NEXT_CURIOSITY]]'];
  }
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
  if (!merged['[[VISUAL_DIAGRAM]]'] && fallback['[[VISUAL_DIAGRAM]]']) {
    merged['[[VISUAL_DIAGRAM]]'] = fallback['[[VISUAL_DIAGRAM]]'];
  }
  return merged;
}

/**
 * Agent 2: Grounded Tag Synthesizer & Experience Director
 * Crew Pipeline: Safety Sentinel -> Real-Source Researcher -> Groq/Gemini Synthesizer -> Experience Director -> Next Curiosity.
 */
export async function fillMissionTags(
  route: CurriculumRouteResult,
  options: TagFillerOptions = {}
): Promise<MissionTagPayload> {
  const missionId = `m_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 7)}`;
  const stepKey = route.roadmapStep ? `step:${route.roadmapStep}` : 'step:0';
  const cacheKey = `${route.topicId}:${stepKey}:${route.templateType}:${route.varkMode}:${route.episodeFormat}`;

  if (options.storage && !options.forceFallback) {
    const cached = await options.storage.getCachedMission(cacheKey);
    if (cached && cached.source !== 'fallback_cache' && (cached.sources?.length ?? 0) > 0) {
      return {
        ...cached,
        missionId,
        ...(route.roadmapTopicId ? { roadmapTopicId: route.roadmapTopicId } : {}),
        ...(route.roadmapTopicTitle ? { roadmapTopicTitle: route.roadmapTopicTitle } : {}),
        ...(route.roadmapStep !== undefined ? { roadmapStep: route.roadmapStep } : {}),
        ...(route.roadmapStepTitle ? { roadmapStepTitle: route.roadmapStepTitle } : {})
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
    varkMode: route.varkMode,
    episodeFormat: route.episodeFormat,
    roadmapStep: route.roadmapStep,
    roadmapStepTitle: route.roadmapStepTitle,
    roadmapStepGoal: route.roadmapStepGoal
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
      tags = backfillRichOptionalTags(groqTags, fallbackTags, route.templateType, route.episodeFormat);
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
      tags = backfillRichOptionalTags(geminiTags, fallbackTags, route.templateType, route.episodeFormat);
      usedProvider = 'gemini';
      synthesizerLabel = `gemini:${geminiModel}`;
    }
  }

  if (!tags) {
    tags = fallbackTags;
    usedProvider = 'fallback_cache';
    synthesizerLabel = 'fallback_cache';
  }

  let critique = evaluateTagsQuality(tags, route.templateType);
  let refinedByCritic = false;
  if (critique.score < 80 && usedProvider !== 'fallback_cache' && options.timeoutMs === undefined) {
    const activeKey = usedProvider === 'groq' ? groqKey : geminiKey;
    const activeModel = usedProvider === 'groq' ? groqModel : geminiModel;
    if (activeKey) {
      const refined = await refineTagsWithCritic({
        draft: tags,
        issues: critique.issues,
        route,
        provider: usedProvider,
        apiKey: activeKey,
        model: activeModel,
        timeoutMs: Math.min(timeoutMs, 8000),
        fetchImpl
      });
      if (refined) {
        tags = backfillRichOptionalTags(refined, fallbackTags, route.templateType, route.episodeFormat);
        critique = evaluateTagsQuality(tags, route.templateType);
        refinedByCritic = true;
      }
    }
  }

  const primarySource = pickPrimarySource(dossier.sources);
  if (primarySource) {
    tags['[[SOURCE_TITLE]]'] = primarySource.title;
    tags['[[SOURCE_URL]]'] = primarySource.url;
  }

  const finalEpisodeFormat = tags['[[EPISODE_FORMAT]]'] ?? route.episodeFormat;
  const finalNextCuriosity = tags['[[NEXT_CURIOSITY]]'];

  const finalSource: MissionTagPayload['source'] =
    dossier.sources.length > 0 && usedProvider !== 'fallback_cache'
      ? 'crew_grounded'
      : usedProvider;

  const crewTrace = [
    'Agent 0: Safety Sentinel (Pass)',
    `Agent 1: Researcher (${dossier.traceLabel})`,
    `Agent 2: Synthesizer (${synthesizerLabel})`,
    `Agent 2.2: Experience Director (${finalEpisodeFormat}, 180s 4-beat arc)`,
    `Agent 2.5: Quality Critic (${critique.score}/100${refinedByCritic ? ', refined' : ''})`,
    `Agent 2.8: Next Curiosity (${finalNextCuriosity?.paths.length ?? 0} paths)`
  ];

  const payload: MissionTagPayload = {
    missionId,
    topicId: route.topicId,
    templateType: route.templateType,
    route: route.route,
    varkMode: route.varkMode,
    episodeFormat: finalEpisodeFormat,
    ...(finalNextCuriosity ? { nextCuriosity: finalNextCuriosity } : {}),
    ...(route.roadmapTopicId ? { roadmapTopicId: route.roadmapTopicId } : {}),
    ...(route.roadmapTopicTitle ? { roadmapTopicTitle: route.roadmapTopicTitle } : {}),
    ...(route.roadmapStep !== undefined ? { roadmapStep: route.roadmapStep } : {}),
    ...(route.roadmapStepTitle ? { roadmapStepTitle: route.roadmapStepTitle } : {}),
    source: finalSource,
    safetyPassed: true,
    ...(dossier.sources.length > 0 ? { sources: dossier.sources } : {}),
    crewTrace,
    tags
  };

  if (options.storage && finalSource !== 'fallback_cache' && dossier.sources.length > 0) {
    await options.storage.saveCachedMission(cacheKey, payload);
  }

  return payload;
}
