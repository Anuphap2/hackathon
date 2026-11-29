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

function isWikipediaUrl(url: string): boolean {
  return /wikipedia\.org/i.test(url);
}

function isUniversityOerUrl(url: string): boolean {
  return /\.(edu|ac\.th)\b|ocw\.mit\.edu|openstax\.org|thaimooc\.org|khanacademy\.org|coursera\.org|edx\.org/i.test(
    url
  );
}

function sanitizeSearchTopic(raw: string): string {
  let cleaned = raw.replace(/\s+/g, ' ').trim();

  // Unwrap subtitle-style boilerplate if it ever leaked into topic text
  const sparkMatch = cleaned.match(
    /^จุดประกายความอยากรู้เรื่อง\s*["']?([^"'\n]+?)["']?(?:\s+ใน\s*\d+\s*นาที(?:\s*\([VARK]\))?)?$/i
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

function stripHtmlTags(raw: string): string {
  return raw
    .replace(/<[^>]*>/g, ' ')
    .replace(/&quot;/g, '"')
    .replace(/&amp;/g, '&')
    .replace(/&#039;/g, "'")
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/\s+/g, ' ')
    .trim();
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

async function callGeminiGroundingModel(
  prompt: string,
  apiKey: string,
  model: string,
  timeoutMs: number,
  fetchImpl: typeof fetch
): Promise<{ ok: boolean; facts: string[]; sources: VerifiedSource[] }> {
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
    return { ok: false, facts: [], sources: [] };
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
  const webSources: VerifiedSource[] = [];
  const wikiSources: VerifiedSource[] = [];

  for (const chunk of chunks) {
    const uri = chunk.web?.uri;
    const title = chunk.web?.title?.trim();
    if (!isValidHttpsUrl(uri) || !title) continue;

    const cleanUrl = uri.trim();
    if (isUniversityOerUrl(cleanUrl)) {
      oerSources.push({ title, url: cleanUrl, provider: 'university_oer' });
    } else if (isWikipediaUrl(cleanUrl)) {
      wikiSources.push({ title, url: cleanUrl, provider: 'wikipedia' });
    } else {
      webSources.push({ title, url: cleanUrl, provider: 'google_search' });
    }
  }

  const orderedSources = [...oerSources, ...webSources, ...wikiSources].slice(0, 4);
  return { ok: true, facts, sources: orderedSources };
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
  const focusClause = roadmapStepGoal ? `\nFocus on this learning goal: ${roadmapStepGoal}` : '';

  const prompt = `Search for accurate, verifiable facts and clear explanations for the learning topic: "${searchTopic}".${focusClause}
Prioritize credible university and open-education sources first (such as MIT OpenCourseWare ocw.mit.edu, OpenStax openstax.org, ThaiMOOC thaimooc.org, .edu, .ac.th, Khan Academy, or peer-reviewed academic publications). If university OER is not available for this topic, cite other credible reference sources (including Wikipedia).
Return 5-6 concrete, high-signal bullet points in Thai/English covering:
1) Core definition & why it matters
2) How it works / key mechanism or formula
3) Real-world example or measurable benchmark
4) Common beginner misconception to avoid`;

  const primary = await callGeminiGroundingModel(prompt, apiKey, model, timeoutMs, fetchImpl);
  if (primary.ok) {
    return { facts: primary.facts, sources: primary.sources };
  }

  const envFallback = getEnvValue(env, 'GEMINI_MODEL');
  const fallbackModel =
    envFallback && envFallback !== model
      ? envFallback
      : model !== FALLBACK_SEARCH_MODEL
        ? FALLBACK_SEARCH_MODEL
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
  ).catch(() => ({ ok: false, facts: [] as string[], sources: [] as VerifiedSource[] }));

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

interface WikipediaSearchHit {
  pageid?: number;
  title?: string;
  snippet?: string;
}

async function fetchWikipediaExtracts(
  lang: 'th' | 'en',
  titles: string[],
  timeoutMs: number,
  fetchImpl: typeof fetch
): Promise<Map<string, string>> {
  const map = new Map<string, string>();
  if (titles.length === 0) return map;

  const endpoint = `https://${lang}.wikipedia.org/w/api.php?action=query&prop=extracts&exintro=1&explaintext=1&exsentences=2&titles=${encodeURIComponent(
    titles.join('|')
  )}&utf8=1&format=json&origin=*`;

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
    Math.min(timeoutMs, 5000)
  ).catch(() => null);

  if (!res || !res.ok) return map;

  const data = (await res.json().catch(() => null)) as {
    query?: { pages?: Record<string, { title?: string; extract?: string }> };
  } | null;
  const pages = data?.query?.pages;
  if (!pages || typeof pages !== 'object') return map;

  for (const page of Object.values(pages)) {
    const title = page.title?.trim();
    const extract = page.extract?.replace(/\s+/g, ' ').trim();
    if (title && extract) {
      map.set(title.toLowerCase(), extract);
    }
  }
  return map;
}

async function queryWikipediaLang(
  lang: 'th' | 'en',
  query: string,
  timeoutMs: number,
  fetchImpl: typeof fetch
): Promise<{ facts: string[]; sources: VerifiedSource[] }> {
  const cleanQuery = query.trim();
  if (!cleanQuery) return { facts: [], sources: [] };

  const endpoint = `https://${lang}.wikipedia.org/w/api.php?action=query&list=search&srsearch=${encodeURIComponent(
    cleanQuery
  )}&utf8=1&format=json&origin=*&srlimit=2`;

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

  const data = (await res.json()) as {
    query?: { search?: WikipediaSearchHit[] };
  };
  const hits = (data.query?.search ?? []).filter((h) => Boolean(h.title?.trim()));
  if (hits.length === 0) {
    return { facts: [], sources: [] };
  }

  const titles = hits.map((h) => h.title!.trim());
  const extracts = await fetchWikipediaExtracts(lang, titles, timeoutMs, fetchImpl);

  const facts: string[] = [];
  const sources: VerifiedSource[] = [];

  for (const hit of hits) {
    const title = hit.title?.trim();
    if (!title) continue;

    const wikiUrl = `https://${lang}.wikipedia.org/wiki/${encodeURIComponent(
      title.replace(/ /g, '_')
    )}`;
    if (!isValidHttpsUrl(wikiUrl)) continue;

    const extract = extracts.get(title.toLowerCase());
    const snippet = stripHtmlTags(hit.snippet ?? '');
    const summary = extract || snippet;
    if (summary) {
      facts.push(`${title}: ${summary}`);
    }

    sources.push({
      title: `${title} (Wikipedia ${lang.toUpperCase()})`,
      url: wikiUrl,
      provider: 'wikipedia'
    });
  }

  return { facts, sources };
}

async function searchWikipediaSources(
  route: CurriculumRouteResult,
  timeoutMs: number,
  fetchImpl: typeof fetch
): Promise<{ facts: string[]; sources: VerifiedSource[] }> {
  const { searchTopic } = extractCleanSearchTopic(route);
  const query = route.matchedPreset
    ? route.matchedPreset.keywords[0] || searchTopic
    : searchTopic;

  if (!query) return { facts: [], sources: [] };

  const hasThai = /[\u0E00-\u0E7F]/.test(query);
  if (hasThai) {
    const thRes = await queryWikipediaLang('th', query, timeoutMs, fetchImpl).catch(() => ({
      facts: [],
      sources: []
    }));
    if (thRes.sources.length > 0) {
      return thRes;
    }

    const asciiTerms = query.match(/[a-zA-Z0-9.+_-]{2,}/g)?.slice(0, 4).join(' ');
    const enQuery = asciiTerms || query;
    const enRes = await queryWikipediaLang('en', enQuery, timeoutMs, fetchImpl).catch(() => ({
      facts: [],
      sources: []
    }));
    if (enRes.sources.length > 0) {
      return enRes;
    }

    return { facts: [], sources: [] };
  }

  const enRes = await queryWikipediaLang('en', query, timeoutMs, fetchImpl).catch(() => ({
    facts: [],
    sources: []
  }));
  if (enRes.sources.length > 0) {
    return enRes;
  }

  const thRes = await queryWikipediaLang('th', query, timeoutMs, fetchImpl).catch(() => ({
    facts: [],
    sources: []
  }));
  if (thRes.sources.length > 0) {
    return thRes;
  }

  return { facts: [], sources: [] };
}

/**
 * Agent 1: Real-Source Researcher (Crew Fact-Finder & Grounding Agent)
 * Queries Gemini Google Search Grounding (university OER priority) + live OpenAlex academic API in parallel,
 * and falls back to live Wikipedia search when primary sources yield 0-1 hits (e.g. Thai-only custom topics).
 * Never fabricates URLs — only includes URLs returned by live sources.
 */
export async function researchRealTopic(
  route: CurriculumRouteResult,
  options: ResearcherOptions = {}
): Promise<ResearchDossier> {
  const fetchImpl = options.fetchImpl ?? fetch;
  const timeoutMs = options.timeoutMs ?? DEFAULT_RESEARCH_TIMEOUT_MS;
  const geminiKey = getEnvValue(options.env, 'GEMINI_API_KEY');
  const searchModel = getEnvValue(options.env, 'GEMINI_SEARCH_MODEL') || DEFAULT_SEARCH_MODEL;

  const tasks: Array<Promise<{ facts: string[]; sources: VerifiedSource[] }>> = [];
  if (geminiKey) {
    tasks.push(
      searchGeminiGroundings(route, geminiKey, searchModel, timeoutMs, fetchImpl, options.env)
    );
  }
  tasks.push(searchAcademicSources(route, timeoutMs, fetchImpl));

  const settled = await Promise.allSettled(tasks);
  const allFacts: string[] = [];
  const dedupedSources = new Map<string, VerifiedSource>();

  const mergeResult = (value: { facts: string[]; sources: VerifiedSource[] }) => {
    for (const fact of value.facts) {
      if (fact && !allFacts.includes(fact)) {
        allFacts.push(fact);
      }
    }
    for (const src of value.sources) {
      if (isValidHttpsUrl(src.url) && !dedupedSources.has(src.url)) {
        dedupedSources.set(src.url, src);
      }
    }
  };

  for (const outcome of settled) {
    if (outcome.status === 'fulfilled') {
      mergeResult(outcome.value);
    }
  }

  if (!route.matchedPreset || dedupedSources.size <= 1) {
    if (dedupedSources.size <= 1) {
      const wikiFallback = await searchWikipediaSources(route, timeoutMs, fetchImpl).catch(() => ({
        facts: [],
        sources: []
      }));
      mergeResult(wikiFallback);
    }
  }

  const sources = Array.from(dedupedSources.values()).slice(0, 6);
  const googleCount = sources.filter((s) => s.provider === 'google_search').length;
  const oerCount = sources.filter((s) => s.provider === 'university_oer').length;
  const openAlexCount = sources.filter((s) => s.provider === 'openalex').length;
  const wikiCount = sources.filter((s) => s.provider === 'wikipedia').length;
  const traceParts: string[] = [];
  if (oerCount > 0) traceParts.push(`university_oer:${oerCount}`);
  if (googleCount > 0) traceParts.push(`google_search:${googleCount}`);
  if (openAlexCount > 0) traceParts.push(`openalex:${openAlexCount}`);
  if (wikiCount > 0) traceParts.push(`wikipedia:${wikiCount}`);

  return {
    verifiedFacts: allFacts.slice(0, 6),
    sources,
    traceLabel: traceParts.length > 0 ? traceParts.join('+') : 'no-live-sources'
  };
}
