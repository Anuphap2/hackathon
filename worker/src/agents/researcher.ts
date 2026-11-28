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

const DEFAULT_SEARCH_MODEL = 'gemini-2.5-flash';
const DEFAULT_RESEARCH_TIMEOUT_MS = 12000;

function stripHtmlTags(raw: string): string {
  return raw
    .replace(/<[^>]*>/g, ' ')
    .replace(/&quot;/g, '"')
    .replace(/&amp;/g, '&')
    .replace(/&#039;/g, "'")
    .replace(/\s+/g, ' ')
    .trim();
}

function isValidHttpsUrl(url: unknown): url is string {
  if (typeof url !== 'string') return false;
  const trimmed = url.trim();
  return trimmed.startsWith('https://') && trimmed.length <= 1500;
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

  const prompt = `Search for accurate, verifiable facts and concise definitions for the learning topic: "${route.topicTitle}" (${route.topicSubtitle}).
Return 3-5 factual bullet points in Thai/English based on grounded search results.`;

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
          maxOutputTokens: 1024,
          thinkingConfig: { thinkingBudget: 0 }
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
    if (isValidHttpsUrl(uri) && title) {
      sources.push({
        title,
        url: uri.trim(),
        provider: 'google_search'
      });
    }
  }

  return { facts, sources: sources.slice(0, 4) };
}

async function queryWikipediaLang(
  lang: 'th' | 'en',
  query: string,
  timeoutMs: number,
  fetchImpl: typeof fetch
): Promise<{ facts: string[]; sources: VerifiedSource[] }> {
  const endpoint = `https://${lang}.wikipedia.org/w/api.php?action=query&list=search&srsearch=${encodeURIComponent(
    query
  )}&format=json&srlimit=2`;

  const res = await fetchWithTimeout(
    fetchImpl,
    endpoint,
    {
      method: 'GET',
      headers: {
        'User-Agent': 'SparkStep-1stEp/1.0 (https://sparkstep.local)',
        Accept: 'application/json'
      }
    },
    timeoutMs
  );

  if (!res.ok) {
    return { facts: [], sources: [] };
  }

  const data = (await res.json()) as {
    query?: {
      search?: Array<{
        title?: string;
        snippet?: string;
      }>;
    };
  };

  const hits = data.query?.search ?? [];
  const facts: string[] = [];
  const sources: VerifiedSource[] = [];

  for (const hit of hits) {
    const title = hit.title?.trim();
    if (!title) continue;
    const cleanSnippet = stripHtmlTags(hit.snippet ?? '');
    if (cleanSnippet) {
      facts.push(`${title}: ${cleanSnippet}`);
    }
    const wikiUrl = `https://${lang}.wikipedia.org/wiki/${encodeURIComponent(
      title.replace(/ /g, '_')
    )}`;
    sources.push({
      title: `${title} (Wikipedia ${lang.toUpperCase()})`,
      url: wikiUrl,
      provider: 'wikipedia'
    });
  }

  return { facts, sources };
}

async function searchWikipedia(
  route: CurriculumRouteResult,
  timeoutMs: number,
  fetchImpl: typeof fetch
): Promise<{ facts: string[]; sources: VerifiedSource[] }> {
  const query = route.matchedPreset
    ? route.matchedPreset.keywords[0] || route.topicTitle
    : route.topicTitle;

  const th = await queryWikipediaLang('th', query, timeoutMs, fetchImpl).catch(() => ({
    facts: [],
    sources: []
  }));
  if (th.sources.length > 0) {
    return th;
  }

  const en = await queryWikipediaLang('en', query, timeoutMs, fetchImpl).catch(() => ({
    facts: [],
    sources: []
  }));
  if (en.sources.length > 0) {
    return en;
  }

  const asciiTerms = query.match(/[a-zA-Z0-9.+_-]{2,}/g)?.slice(0, 3).join(' ');
  if (asciiTerms && asciiTerms.toLowerCase() !== query.toLowerCase()) {
    const enAscii = await queryWikipediaLang('en', asciiTerms, timeoutMs, fetchImpl).catch(
      () => ({ facts: [], sources: [] })
    );
    if (enAscii.sources.length > 0) {
      return enAscii;
    }

    const thAscii = await queryWikipediaLang('th', asciiTerms, timeoutMs, fetchImpl).catch(
      () => ({ facts: [], sources: [] })
    );
    if (thAscii.sources.length > 0) {
      return thAscii;
    }
  }

  return { facts: [], sources: [] };
}

/**
 * Agent 1: Real-Source Researcher (Crew Fact-Finder & Grounding Agent)
 * Queries Gemini Google Search Grounding + live Wikipedia API in parallel.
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
  tasks.push(searchWikipedia(route, timeoutMs, fetchImpl));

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
  const wikiCount = sources.filter((s) => s.provider === 'wikipedia').length;
  const traceParts: string[] = [];
  if (googleCount > 0) traceParts.push(`google_search:${googleCount}`);
  if (wikiCount > 0) traceParts.push(`wikipedia:${wikiCount}`);

  return {
    verifiedFacts: allFacts.slice(0, 6),
    sources,
    traceLabel: traceParts.length > 0 ? traceParts.join('+') : 'no-live-sources'
  };
}
