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
const DEFAULT_RESEARCH_TIMEOUT_MS = 12000;

function isValidHttpsUrl(url: unknown): url is string {
  if (typeof url !== 'string') return false;
  const trimmed = url.trim();
  return trimmed.startsWith('https://') && trimmed.length <= 1500;
}

function isWikipediaUrl(url: string): boolean {
  return /wikipedia\.org/i.test(url);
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

async function searchGeminiGroundings(
  route: CurriculumRouteResult,
  apiKey: string,
  model: string,
  timeoutMs: number,
  fetchImpl: typeof fetch
): Promise<{ facts: string[]; sources: VerifiedSource[] }> {
  const endpoint = `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(
    model
  )}:generateContent?key=${encodeURIComponent(apiKey)}`;

  const prompt = `Search for accurate, verifiable facts and free university open-courseware / textbook explanations for the learning topic: "${route.topicTitle}" (${route.topicSubtitle}).
Prioritize credible university and open-education sources such as MIT OpenCourseWare (ocw.mit.edu), OpenStax (openstax.org), ThaiMOOC (thaimooc.org), .edu, .ac.th, Khan Academy, or peer-reviewed academic publications. Do NOT cite Wikipedia.
Return 5-6 concrete, high-signal bullet points in Thai/English covering:
1) Core definition & why it matters
2) How it works / key mechanism or formula
3) Real-world example or measurable benchmark
4) Common beginner misconception to avoid`;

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
    return { facts: [], sources: [] };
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
  const sources: VerifiedSource[] = [];
  for (const chunk of chunks) {
    const uri = chunk.web?.uri;
    const title = chunk.web?.title?.trim();
    if (isValidHttpsUrl(uri) && title && !isWikipediaUrl(uri)) {
      const isUniversityOer =
        /\.(edu|ac\.th)\b|ocw\.mit\.edu|openstax\.org|thaimooc\.org|khanacademy\.org|coursera\.org|edx\.org/i.test(
          uri
        );
      sources.push({
        title,
        url: uri.trim(),
        provider: isUniversityOer ? 'university_oer' : 'google_search'
      });
    }
  }

  return { facts, sources: sources.slice(0, 4) };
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
  const query = route.matchedPreset
    ? route.matchedPreset.keywords[0] || route.topicTitle
    : route.topicTitle;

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
 * Queries Gemini Google Search Grounding (university OER priority) + live OpenAlex academic API in parallel.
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
    tasks.push(searchGeminiGroundings(route, geminiKey, searchModel, timeoutMs, fetchImpl));
  }
  tasks.push(searchAcademicSources(route, timeoutMs, fetchImpl));

  const settled = await Promise.allSettled(tasks);
  const allFacts: string[] = [];
  const dedupedSources = new Map<string, VerifiedSource>();

  for (const outcome of settled) {
    if (outcome.status !== 'fulfilled') continue;
    for (const fact of outcome.value.facts) {
      if (fact && !allFacts.includes(fact)) {
        allFacts.push(fact);
      }
    }
    for (const src of outcome.value.sources) {
      if (isValidHttpsUrl(src.url) && !dedupedSources.has(src.url)) {
        dedupedSources.set(src.url, src);
      }
    }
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
