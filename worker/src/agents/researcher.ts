import type { VerifiedSource } from '@sparkstep/shared';
import type { WorkerEnv } from '../env.js';
import { getEnvValue } from '../env.js';
import type { CurriculumRouteResult } from './curriculumRouter.js';

export interface ResearchDossier {
  verifiedFacts: string[];
  sources: VerifiedSource[];
  traceLabel: string;
}

export interface ResearcherOptions {
  env?: WorkerEnv;
  fetchImpl?: typeof fetch;
  timeoutMs?: number;
}

const DEFAULT_SEARCH_MODEL = 'gemini-3.5-flash';
const FALLBACK_SEARCH_MODEL = 'gemini-2.5-flash';
const DEFAULT_RESEARCH_TIMEOUT_MS = 12000;

type ExtendedCurriculumRoute = CurriculumRouteResult & {
  searchTopic?: string;
  roadmapStepTitle?: string;
  roadmapStepGoal?: string;
};

function isValidHttpsUrl(url: unknown): url is string {
  if (typeof url !== 'string') return false;
  const trimmed = url.trim();
  return trimmed.startsWith('https://') && trimmed.length <= 1500;
}

function isUntrustedSource(url: string, title = ''): boolean {
  const combined = `${url} ${title}`;
  return /wikipedia\.org|wikimedia\.org|wikidata\.org|wiktionary\.org|wikibooks\.org|wikiversity\.org|wikihow\.com|fandom\.com|wikia\.com|quora\.com|reddit\.com|pantip\.com|facebook\.com|instagram\.com|tiktok\.com|twitter\.com|x\.com|threads\.net|\bwikipedia\b|วิกิพีเดีย/i.test(
    combined
  );
}

function isUniversityOerSource(url: string, title = ''): boolean {
  const combined = `${url} ${title}`;
  return /\.(edu|ac\.th|ac\.uk|edu\.au|edu\.sg)\b|ocw\.mit\.edu|openstax\.org|thaimooc\.org|khanacademy\.org|coursera\.org|edx\.org|mit\.edu|stanford\.edu|harvard\.edu|berkeley\.edu|chula\.ac\.th|mahidol\.ac\.th|tu\.ac\.th|ku\.ac\.th|cmu\.ac\.th|kmitl\.ac\.th|kmutt\.ac\.th|MIT OpenCourseWare|OpenStax|ThaiMOOC|Khan Academy/i.test(
    combined
  );
}

function isAuthoritativeWebSource(url: string, title = ''): boolean {
  const combined = `${url} ${title}`;
  return /\.(gov|go\.th|or\.th|mil)\b|doi\.org|pubmed|ncbi\.nlm\.nih\.gov|nih\.gov|cdc\.gov|who\.int|unesco\.org|worldbank\.org|imf\.org|oecd\.org|nature\.com|science\.org|sciencedirect\.com|springer\.com|ieee\.org|acm\.org|arxiv\.org|jstor\.org|nstda\.or\.th|nia\.or\.th|depa\.or\.th|bot\.or\.th|set\.or\.th|setinvestnow\.com|sec\.or\.th|etda\.or\.th|royin\.go\.th|moph\.go\.th|mayoclinic\.org|clevelandclinic\.org|britannica\.com|investopedia\.com|hbr\.org|nasa\.gov|developer\.mozilla\.org|w3\.org|docs\.python\.org|react\.dev|typescriptlang\.org|nodejs\.org|cloud\.google\.com|learn\.microsoft\.com|aws\.amazon\.com|kubernetes\.io|docker\.com|postgresql\.org/i.test(
    combined
  );
}

function sanitizeSearchTopic(raw: string): string {
  let cleaned = raw.replace(/\s+/g, ' ').trim();

  // Unwrap subtitle-style boilerplate if it ever leaked into topic text
  const sparkMatch = cleaned.match(
    /^(?:จุดประกายความอยากรู้|ทำความรู้จัก)เรื่อง\s*["']?([^"'\n]+?)["']?(?:\s+ใน\s*\d+\s*นาที(?:\s*\([VARK]\))?)?$/i
  );
  if (sparkMatch?.[1]) {
    cleaned = sparkMatch[1].trim();
  }

  cleaned = cleaned
    .replace(/^(?:custom[-:\s]+)+/i, '')
    .replace(/\bcustom[-:]\s*/gi, '')
    .replace(/(?:^|\s)custom(?=\s|$)/gi, ' ')
    .replace(/^(?:ปูพื้นฐาน|แก่นสำคัญของ|ฝึกใช้|สรุปและต่อยอด|ขั้นที่\s*\d+)\s*[:：\-]?\s*/i, '')
    .replace(/\s*\(Level\s+\d+[:：][^)]*\)\s*$/i, '')
    .replace(/\s*\([VARK]\)\s*$/i, '')
    .replace(/\s+/g, ' ')
    .trim();

  return cleaned;
}

function extractCleanSearchTopic(route: CurriculumRouteResult): {
  searchTopic: string;
  roadmapStepGoal?: string;
} {
  const ext = route as ExtendedCurriculumRoute;
  const raw = ext.searchTopic?.trim() || route.topicTitle;
  const sanitized = sanitizeSearchTopic(raw);
  const fallback = sanitizeSearchTopic(route.topicTitle) || route.topicTitle.trim();
  const goal = ext.roadmapStepGoal?.trim();
  return {
    searchTopic: sanitized || fallback,
    ...(goal ? { roadmapStepGoal: goal } : {})
  };
}

async function fetchWithTimeout(
  fetchImpl: typeof fetch,
  url: string,
  init: RequestInit,
  timeoutMs: number
): Promise<Response> {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  try {
    return await fetchImpl(url, { ...init, signal: controller.signal });
  } finally {
    clearTimeout(timer);
  }
}

interface GeminiGroundingResult {
  ok: boolean;
  facts: string[];
  sources: VerifiedSource[];
  hadOnlyUntrustedSources: boolean;
}

async function callGeminiGroundingModel(
  prompt: string,
  apiKey: string,
  model: string,
  timeoutMs: number,
  fetchImpl: typeof fetch
): Promise<GeminiGroundingResult> {
  const endpoint = `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(
    model
  )}:generateContent?key=${encodeURIComponent(apiKey)}`;

  const res = await fetchWithTimeout(
    fetchImpl,
    endpoint,
    {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        contents: [{ role: 'user', parts: [{ text: prompt }] }],
        tools: [{ google_search: {} }],
        generationConfig: {
          temperature: 0.2,
          maxOutputTokens: 1400
        }
      })
    },
    timeoutMs
  );

  if (!res.ok) {
    return { ok: false, facts: [], sources: [], hadOnlyUntrustedSources: false };
  }

  const data = (await res.json()) as {
    candidates?: Array<{
      content?: { parts?: Array<{ text?: string }> };
      groundingMetadata?: {
        groundingChunks?: Array<{
          web?: { title?: string; uri?: string };
        }>;
      };
    }>;
  };

  const candidate = data.candidates?.[0];
  const rawText = candidate?.content?.parts?.map((p) => p.text ?? '').join('\n').trim() ?? '';
  const facts = rawText
    .split(/\r?\n/)
    .map((line) => line.replace(/^[-*•\d.)\s]+/, '').trim())
    .filter((line) => line.length >= 12)
    .slice(0, 5);

  const chunks = candidate?.groundingMetadata?.groundingChunks ?? [];
  const oerSources: VerifiedSource[] = [];
  const authoritativeSources: VerifiedSource[] = [];
  const webSources: VerifiedSource[] = [];
  let rejectedCount = 0;

  for (const chunk of chunks) {
    const uri = chunk.web?.uri;
    const title = chunk.web?.title?.trim();
    if (!isValidHttpsUrl(uri) || !title) continue;

    const cleanUrl = uri.trim();
    if (isUntrustedSource(cleanUrl, title)) {
      rejectedCount += 1;
      continue;
    }

    if (isUniversityOerSource(cleanUrl, title)) {
      oerSources.push({ title, url: cleanUrl, provider: 'university_oer' });
    } else if (isAuthoritativeWebSource(cleanUrl, title)) {
      authoritativeSources.push({ title, url: cleanUrl, provider: 'google_search' });
    } else {
      webSources.push({ title, url: cleanUrl, provider: 'google_search' });
    }
  }

  const orderedSources = [...oerSources, ...authoritativeSources, ...webSources].slice(0, 4);
  if (orderedSources.length === 0 && rejectedCount > 0) {
    return { ok: true, facts: [], sources: [], hadOnlyUntrustedSources: true };
  }

  return { ok: true, facts, sources: orderedSources, hadOnlyUntrustedSources: false };
}

function buildGoogleSearchPrompt(
  searchTopic: string,
  roadmapStepGoal: string | undefined,
  strictAuthorityOnly: boolean
): string {
  const focusClause = roadmapStepGoal ? `\nFocus on this learning goal: ${roadmapStepGoal}` : '';
  const strictClause = strictAuthorityOnly
    ? '\nSTRICT REQUIREMENT: Search ONLY authoritative institutional domains (.edu, .ac.th, .gov, .go.th, .or.th, PubMed/NIH/NCBI, IEEE, ACM, Nature, MIT OCW, OpenStax, ThaiMOOC, Khan Academy, official documentation). Exclude wikipedia.org and all wiki/forum sites (-site:wikipedia.org).'
    : '';

  return `Use Google Search to find accurate, verifiable facts from authoritative, high-credibility sources for the learning topic: "${searchTopic}".${focusClause}${strictClause}
Prioritize credible university, academic, government, and official institutional sources first (such as .edu, .ac.th, MIT OpenCourseWare ocw.mit.edu, OpenStax openstax.org, ThaiMOOC thaimooc.org, Khan Academy, peer-reviewed journals/PubMed/DOI/IEEE, .gov, .go.th, .or.th, WHO, or official technical documentation).
NEVER cite or rely on Wikipedia, Wikimedia, wikiHow, Fandom, Quora, Reddit, Pantip, social media, or unverified personal blogs/forums.
Return 5-6 concrete, high-signal bullet points in Thai/English covering:
1) Core definition & why it matters
2) How it works / key mechanism or formula
3) Real-world example or measurable benchmark
4) Common beginner misconception to avoid`;
}

async function searchGeminiGroundings(
  route: CurriculumRouteResult,
  apiKey: string,
  model: string,
  timeoutMs: number,
  fetchImpl: typeof fetch,
  env?: WorkerEnv
): Promise<{ facts: string[]; sources: VerifiedSource[] }> {
  const { searchTopic, roadmapStepGoal } = extractCleanSearchTopic(route);
  const prompt = buildGoogleSearchPrompt(searchTopic, roadmapStepGoal, false);

  const primary = await callGeminiGroundingModel(prompt, apiKey, model, timeoutMs, fetchImpl).catch(
    (): GeminiGroundingResult => ({
      ok: false,
      facts: [],
      sources: [],
      hadOnlyUntrustedSources: false
    })
  );

  if (primary.ok && primary.sources.length > 0) {
    return { facts: primary.facts, sources: primary.sources };
  }

  if (primary.ok && primary.hadOnlyUntrustedSources) {
    const strictPrompt = buildGoogleSearchPrompt(searchTopic, roadmapStepGoal, true);
    const strictRetry = await callGeminiGroundingModel(
      strictPrompt,
      apiKey,
      model,
      timeoutMs,
      fetchImpl
    ).catch((): GeminiGroundingResult => ({
      ok: false,
      facts: [],
      sources: [],
      hadOnlyUntrustedSources: false
    }));
    if (strictRetry.ok && strictRetry.sources.length > 0) {
      return { facts: strictRetry.facts, sources: strictRetry.sources };
    }
    return { facts: [], sources: [] };
  }

  if (primary.ok) {
    return { facts: primary.facts, sources: primary.sources };
  }

  const envFallback = getEnvValue(env, 'GEMINI_MODEL');
  const fallbackModel =
    model !== FALLBACK_SEARCH_MODEL
      ? FALLBACK_SEARCH_MODEL
      : envFallback && envFallback !== model
        ? envFallback
        : undefined;

  if (!fallbackModel) {
    return { facts: [], sources: [] };
  }

  const retried = await callGeminiGroundingModel(
    prompt,
    apiKey,
    fallbackModel,
    timeoutMs,
    fetchImpl
  ).catch((): GeminiGroundingResult => ({
    ok: false,
    facts: [],
    sources: [],
    hadOnlyUntrustedSources: false
  }));

  return { facts: retried.facts, sources: retried.sources };
}

function reconstructAbstract(inverted?: Record<string, number[]>): string {
  if (!inverted || typeof inverted !== 'object') return '';
  const words: Array<[number, string]> = [];
  for (const [word, positions] of Object.entries(inverted)) {
    if (!Array.isArray(positions)) continue;
    for (const pos of positions) {
      if (typeof pos === 'number' && pos >= 0 && pos < 60) {
        words.push([pos, word]);
      }
    }
  }
  words.sort((a, b) => a[0] - b[0]);
  return words
    .map(([, w]) => w)
    .join(' ')
    .replace(/\s+/g, ' ')
    .trim();
}

interface OpenAlexWork {
  title?: string;
  publication_year?: number;
  doi?: string;
  primary_location?: {
    landing_page_url?: string;
    source?: { display_name?: string };
  };
  authorships?: Array<{
    institutions?: Array<{ display_name?: string }>;
  }>;
  abstract_inverted_index?: Record<string, number[]>;
}

async function queryOpenAlex(
  query: string,
  timeoutMs: number,
  fetchImpl: typeof fetch
): Promise<{ facts: string[]; sources: VerifiedSource[] }> {
  const endpoint = `https://api.openalex.org/works?search=${encodeURIComponent(
    query
  )}&per-page=3&select=id,title,publication_year,primary_location,authorships,doi,abstract_inverted_index`;

  const res = await fetchWithTimeout(
    fetchImpl,
    endpoint,
    {
      method: 'GET',
      headers: {
        'User-Agent': 'SparkStep-1stEp/1.0 (mailto:sparkstep@example.com)',
        Accept: 'application/json'
      }
    },
    timeoutMs
  );

  if (!res.ok) {
    return { facts: [], sources: [] };
  }

  const data = (await res.json()) as { results?: OpenAlexWork[] };
  const works = data.results ?? [];
  const facts: string[] = [];
  const sources: VerifiedSource[] = [];

  for (const work of works) {
    const title = work.title?.trim();
    if (!title) continue;

    const url = work.primary_location?.landing_page_url?.trim() || work.doi?.trim();
    if (!isValidHttpsUrl(url)) continue;

    const inst = work.authorships?.[0]?.institutions?.[0]?.display_name?.trim();
    const journal = work.primary_location?.source?.display_name?.trim();
    const year = work.publication_year;
    const attribution = [inst || journal, year ? String(year) : null].filter(Boolean).join(', ');

    const abstractSnippet = reconstructAbstract(work.abstract_inverted_index);
    const factLine = abstractSnippet
      ? `${title}${attribution ? ` (${attribution})` : ''}: ${abstractSnippet}`
      : `${title}${attribution ? ` (${attribution})` : ''}`;
    facts.push(factLine);

    sources.push({
      title: attribution ? `${title} (${attribution})` : title,
      url,
      provider: 'openalex'
    });
  }

  return { facts, sources };
}

async function searchAcademicSources(
  route: CurriculumRouteResult,
  timeoutMs: number,
  fetchImpl: typeof fetch
): Promise<{ facts: string[]; sources: VerifiedSource[] }> {
  const { searchTopic } = extractCleanSearchTopic(route);
  const query = route.matchedPreset
    ? route.matchedPreset.keywords[0] || searchTopic
    : searchTopic;

  const direct = await queryOpenAlex(query, timeoutMs, fetchImpl).catch(() => ({
    facts: [],
    sources: []
  }));
  if (direct.sources.length > 0) {
    return direct;
  }

  const asciiTerms = query.match(/[a-zA-Z0-9.+_-]{2,}/g)?.slice(0, 3).join(' ');
  if (asciiTerms && asciiTerms.toLowerCase() !== query.toLowerCase()) {
    const asciiRes = await queryOpenAlex(asciiTerms, timeoutMs, fetchImpl).catch(() => ({
      facts: [],
      sources: []
    }));
    if (asciiRes.sources.length > 0) {
      return asciiRes;
    }
  }

  return { facts: [], sources: [] };
}

/**
 * Agent 1: Real-Source Researcher (Crew Fact-Finder & Grounding Agent)
 * Always runs Gemini Google Search Grounding FIRST (prioritizing university OER and authoritative sources,
 * strictly excluding Wikipedia and unverified wikis/forums), then supplements with live OpenAlex academic API
 * when needed. Never fabricates URLs — only includes URLs returned by live credible sources.
 */
export async function researchRealTopic(
  route: CurriculumRouteResult,
  options: ResearcherOptions = {}
): Promise<ResearchDossier> {
  const fetchImpl = options.fetchImpl ?? fetch;
  const timeoutMs = options.timeoutMs ?? DEFAULT_RESEARCH_TIMEOUT_MS;
  const geminiKey = getEnvValue(options.env, 'GEMINI_API_KEY');
  const searchModel = getEnvValue(options.env, 'GEMINI_SEARCH_MODEL') || DEFAULT_SEARCH_MODEL;

  const allFacts: string[] = [];
  const dedupedSources = new Map<string, VerifiedSource>();

  const mergeResult = (value: { facts: string[]; sources: VerifiedSource[] }) => {
    for (const fact of value.facts) {
      if (fact && !allFacts.includes(fact)) {
        allFacts.push(fact);
      }
    }
    for (const src of value.sources) {
      if (isValidHttpsUrl(src.url) && !isUntrustedSource(src.url, src.title) && !dedupedSources.has(src.url)) {
        dedupedSources.set(src.url, src);
      }
    }
  };

  // 1. Always execute Google Search Grounding first when GEMINI_API_KEY is available
  if (geminiKey) {
    const googleResult = await searchGeminiGroundings(
      route,
      geminiKey,
      searchModel,
      timeoutMs,
      fetchImpl,
      options.env
    ).catch(() => ({ facts: [], sources: [] }));
    mergeResult(googleResult);
  }

  // 2. Supplement with peer-reviewed OpenAlex academic sources when Google Search has < 3 sources/facts
  if (dedupedSources.size < 3 || allFacts.length < 3) {
    const academicResult = await searchAcademicSources(route, timeoutMs, fetchImpl).catch(() => ({
      facts: [],
      sources: []
    }));
    mergeResult(academicResult);
  }

  const sources = Array.from(dedupedSources.values()).slice(0, 6);
  const googleCount = sources.filter((s) => s.provider === 'google_search').length;
  const oerCount = sources.filter((s) => s.provider === 'university_oer').length;
  const openAlexCount = sources.filter((s) => s.provider === 'openalex').length;
  const traceParts: string[] = [];
  if (oerCount > 0) traceParts.push(`university_oer:${oerCount}`);
  if (googleCount > 0) traceParts.push(`google_search:${googleCount}`);
  if (openAlexCount > 0) traceParts.push(`openalex:${openAlexCount}`);

  return {
    verifiedFacts: allFacts.slice(0, 6),
    sources,
    traceLabel: traceParts.length > 0 ? traceParts.join('+') : 'no-live-sources'
  };
}
