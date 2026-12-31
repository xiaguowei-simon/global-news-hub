#!/usr/bin/env node
import fs from 'node:fs/promises';
import path from 'node:path';
import crypto from 'node:crypto';
import { fileURLToPath } from 'node:url';
import { XMLParser } from 'fast-xml-parser';
import {
  cacheKey,
  normalizeForCache,
  translateAllWithCache,
} from './translate-utils.mjs';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(__dirname, '..');
const CATALOG_PATH = path.join(__dirname, 'media-catalog.json');
const DATA_DIR = path.join(ROOT, 'public', 'data');
const ARCHIVES_DIR = path.join(DATA_DIR, 'archives');

const USER_AGENT =
  'GlobalNewsHub/1.1 (+https://xiaguowei-simon.github.io/global-news-hub/; personal-research-rss-reader)';
const FETCH_TIMEOUT_MS = 12000;
const MAX_RETRIES = 2;
const CONCURRENCY = 6;
const MAX_ITEMS_PER_FEED = 10;
const MAX_ARTICLE_AGE_DAYS = 14;
const MAX_ARCHIVE_DAYS = 30;

const VERIFY_ONLY = process.argv.includes('--verify-only');
const SKIP_TRANSLATE = process.argv.includes('--skip-translate');

const xmlParser = new XMLParser({
  ignoreAttributes: false,
  attributeNamePrefix: '@_',
  textNodeName: '#text',
  trimValues: true,
  parseTagValue: false,
});

const STOP_WORDS = new Set([
  'the', 'and', 'for', 'with', 'from', 'that', 'this', 'have', 'has', 'had', 'are', 'was',
  'were', 'will', 'would', 'could', 'should', 'about', 'into', 'over', 'after', 'before',
  'between', 'under', 'above', 'more', 'most', 'some', 'such', 'than', 'then', 'them',
  'they', 'their', 'there', 'what', 'when', 'where', 'which', 'while', 'who', 'whom',
  'why', 'how', 'not', 'but', 'all', 'any', 'can', 'may', 'new', 'news', 'says', 'said',
  'say', 'amid', 'just', 'like', 'make', 'makes', 'made', 'take', 'takes', 'back', 'out',
  'off', 'its', 'his', 'her', 'our', 'your', 'you', 'one', 'two', 'three', 'first', 'last',
  'year', 'years', 'week', 'weeks', 'day', 'days', 'time', 'world', 'live', 'updates',
  'update', 'latest', 'watch', 'video', 'podcast', 'review', 'opinion', 'editorial',
  'analysis', 'briefing', 'report', 'reports', 'top', 'today', 'now', 'still', 'also',
  // DE / FR / ES common stop words
  'der', 'die', 'das', 'und', 'mit', 'von', 'für', 'auf', 'ist', 'sind', 'ein', 'eine',
  'nicht', 'sich', 'dem', 'den', 'des', 'bei', 'nach', 'aus', 'zum', 'zur', 'über',
  'les', 'des', 'une', 'pour', 'dans', 'par', 'sur', 'avec', 'plus', 'est', 'sont', 'qui',
  'que', 'aux', 'los', 'las', 'del', 'por', 'para', 'con', 'una', 'como', 'más', 'pero',
]);

const SHORT_ALLOWED_TOKENS = new Set([
  'ai', 'eu', 'un', 'us', 'uk', 'g7', 'g20', 'fed', 'ecb', 'imf', 'wto', 'oil', 'gas',
  'war', 'tax', 'gdp', 'cpi', 'ev', '5g', 'ipo', 'sec', 'doj', 'fbi', 'cia', 'who', 'f1',
]);

function stripHtml(raw) {
  if (!raw || typeof raw !== 'string') return '';
  return raw
    .replace(/<!\[CDATA\[([\s\S]*?)\]\]>/g, '$1')
    .replace(/<script[\s\S]*?<\/script>/gi, ' ')
    .replace(/<style[\s\S]*?<\/style>/gi, ' ')
    .replace(/<[^>]+>/g, ' ')
    .replace(/&nbsp;/gi, ' ')
    .replace(/&amp;/gi, '&')
    .replace(/&lt;/gi, '<')
    .replace(/&gt;/gi, '>')
    .replace(/&quot;/gi, '"')
    .replace(/&#39;|&apos;/gi, "'")
    .replace(/&#(\d+);/g, (_, n) => String.fromCodePoint(Number(n)))
    .replace(/&#x([0-9a-f]+);/gi, (_, h) => String.fromCodePoint(parseInt(h, 16)))
    .replace(/\s+/g, ' ')
    .trim();
}

function textOf(node) {
  if (node == null) return '';
  if (typeof node === 'string' || typeof node === 'number') return String(node);
  if (Array.isArray(node)) return textOf(node[0]);
  if (typeof node === 'object') {
    if (typeof node['#text'] === 'string') return node['#text'];
    if (typeof node['@_href'] === 'string') return node['@_href'];
  }
  return '';
}

function extractLink(item) {
  if (typeof item.link === 'string') return item.link.trim();
  if (Array.isArray(item.link)) {
    const alt = item.link.find((l) => l?.['@_rel'] === 'alternate' && l?.['@_href']);
    if (alt) return String(alt['@_href']).trim();
    const firstHref = item.link.find((l) => l?.['@_href']);
    if (firstHref) return String(firstHref['@_href']).trim();
  }
  if (item.link && typeof item.link === 'object') {
    if (item.link['@_href']) return String(item.link['@_href']).trim();
    if (item.link['#text']) return String(item.link['#text']).trim();
  }
  const guid = textOf(item.guid);
  if (guid.startsWith('http://') || guid.startsWith('https://')) return guid.trim();
  return '';
}

function extractImage(item) {
  const tryUrl = (val) => {
    if (typeof val !== 'string') return null;
    const clean = val.trim();
    if (
      /^https?:\/\/.+\.(jpg|jpeg|png|webp|avif|gif)(\?.*)?$/i.test(clean) ||
      /^https?:\/\/(ichef\.bbci|i\.guim|static01\.nyt|images\.wsj|assets\.bwbx|s\.france24|static\.dw|img\.zeit|cdn\.prod\.www\.spiegel|imagenes\.elpais|static\.euronews|e3\.365dm|image\.cnbcfm|api\.time|media\.npr|media\.newyorker|www\.ft\.com\/__origami|www\.economist\.com\/cdn-cgi)/i.test(
        clean
      )
    ) {
      return clean;
    }
    return null;
  };

  const mediaCandidates = []
    .concat(item['media:content'] || [])
    .concat(item['media:thumbnail'] || [])
    .concat(item.enclosure || []);

  for (const m of mediaCandidates) {
    if (!m || typeof m !== 'object') continue;
    const url = m['@_url'] || m['@_href'];
    const type = String(m['@_type'] || '');
    if (url && (!type || type.startsWith('image/'))) {
      const valid =
        tryUrl(url) || (type.startsWith('image/') && /^https?:\/\//i.test(url) ? url : null);
      if (valid) return valid;
    }
  }

  const group = item['media:group'];
  if (group && typeof group === 'object') {
    const nested = [].concat(group['media:content'] || []).concat(group['media:thumbnail'] || []);
    for (const m of nested) {
      const url = m?.['@_url'];
      if (url && /^https?:\/\//i.test(url)) return url;
    }
  }

  return null;
}

function extractCategories(item) {
  const raw = [].concat(item.category || []);
  return raw
    .map((c) => stripHtml(textOf(c)))
    .filter(Boolean)
    .slice(0, 6);
}

function detectFeedLanguage(source, feed) {
  const label = String(feed.label || '');
  if (/\(FR\)/i.test(label)) return 'fr';
  if (/\(DE\)/i.test(label)) return 'de';
  if (/\(ES\)/i.test(label)) return 'es';
  if (/\(EN\)|English/i.test(label)) return 'en';
  return source.language || 'en';
}

function classifyContentType(title, url, rawCategories, feedLabel) {
  const haystack = `${title} ${url} ${rawCategories.join(' ')} ${feedLabel}`.toLowerCase();
  if (
    /\b(opinion|editorial|commentisfree|commentary|op-ed|columnist|letters?|guest essay|viewpoint|kolumne|kommentar|tribune)\b/.test(
      haystack
    ) ||
    /\/(opinion|commentisfree|editorial|columns?)\//.test(url.toLowerCase())
  ) {
    return 'opinion';
  }
  if (
    /\b(analysis|explainer|deep dive|in-depth|special report|briefing|long read|investigation|essays?|feature|hintergrund)\b/.test(
      haystack
    ) ||
    feedLabel.toLowerCase().includes('essay') ||
    feedLabel.toLowerCase().includes('international')
  ) {
    return 'analysis';
  }
  return 'news';
}

function isLikelyBreaking(title, publishedAtMs, nowMs) {
  const ageHours = (nowMs - publishedAtMs) / 3600000;
  if (ageHours < 0 || ageHours > 6) return false;
  return /\b(breaking|urgent|alert|just in|live updates|eilmeldung|alerte)\b/i.test(title);
}

export function tokenizeHeadline(text) {
  const normalized = text
    .toLowerCase()
    .normalize('NFKD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/['’]s\b/g, '')
    .replace(/[^a-z0-9\s-]/g, ' ');
  const parts = normalized.split(/[\s-]+/).filter(Boolean);
  const tokens = [];
  for (const p of parts) {
    if (STOP_WORDS.has(p)) continue;
    if (p.length >= 3 || SHORT_ALLOWED_TOKENS.has(p)) {
      tokens.push(p);
    }
  }
  return Array.from(new Set(tokens));
}

export function clusterArticles(articles) {
  const tokenMap = new Map();
  const docFreq = new Map();

  for (const a of articles) {
    const toks = tokenizeHeadline(a.title);
    tokenMap.set(a.id, toks);
    for (const t of toks) {
      docFreq.set(t, (docFreq.get(t) || 0) + 1);
    }
  }

  const totalDocs = Math.max(articles.length, 1);
  const idf = (t) => Math.log(1 + totalDocs / (docFreq.get(t) || 1));

  const clusters = [];
  const assigned = new Set();

  const sorted = [...articles].sort(
    (a, b) => new Date(b.publishedAt).getTime() - new Date(a.publishedAt).getTime()
  );

  for (let i = 0; i < sorted.length; i++) {
    const seed = sorted[i];
    if (assigned.has(seed.id)) continue;
    const seedTokens = tokenMap.get(seed.id) || [];
    if (seedTokens.length < 2) continue;
    const seedSet = new Set(seedTokens);
    const seedTime = new Date(seed.publishedAt).getTime();

    const members = [seed];
    const memberSources = new Set([seed.sourceId]);
    const sharedCounter = new Map();

    for (let j = i + 1; j < sorted.length; j++) {
      const cand = sorted[j];
      if (assigned.has(cand.id)) continue;
      if (memberSources.has(cand.sourceId)) continue;

      const candTime = new Date(cand.publishedAt).getTime();
      if (Math.abs(seedTime - candTime) > 48 * 3600 * 1000) continue;

      const candTokens = tokenMap.get(cand.id) || [];
      if (candTokens.length < 2) continue;

      const overlap = candTokens.filter((t) => seedSet.has(t));
      if (overlap.length < 2) continue;

      const overlapWeight = overlap.reduce((acc, t) => acc + idf(t), 0);
      const union = new Set([...seedTokens, ...candTokens]);
      let unionWeight = 0;
      for (const t of union) unionWeight += idf(t);
      const weightedSim = unionWeight > 0 ? overlapWeight / unionWeight : 0;

      const strongMatch =
        (overlap.length >= 3 && weightedSim >= 0.24) ||
        (overlap.length >= 2 && weightedSim >= 0.34 && overlapWeight >= 5.2);

      if (strongMatch) {
        members.push(cand);
        memberSources.add(cand.sourceId);
        for (const t of overlap) {
          sharedCounter.set(t, (sharedCounter.get(t) || 0) + 1);
        }
      }
    }

    if (memberSources.size >= 2) {
      const clusterId = `evt-${crypto
        .createHash('sha1')
        .update(
          members
            .map((m) => m.id)
            .sort()
            .join('|')
        )
        .digest('hex')
        .slice(0, 10)}`;

      for (const m of members) {
        assigned.add(m.id);
        m.clusterId = clusterId;
      }

      const keywords = [...sharedCounter.entries()]
        .sort((a, b) => b[1] * idf(b[0]) - a[1] * idf(a[0]))
        .slice(0, 6)
        .map(([k]) => k);

      const catCounts = new Map();
      for (const m of members) {
        catCounts.set(m.category, (catCounts.get(m.category) || 0) + 1);
      }
      const primaryCategory = [...catCounts.entries()].sort((a, b) => b[1] - a[1])[0][0];

      const latestTime = Math.max(...members.map((m) => new Date(m.publishedAt).getTime()));
      clusters.push({
        id: clusterId,
        title: seed.title,
        titleZh: seed.titleZh || null,
        keywords,
        category: primaryCategory,
        articleIds: members.map((m) => m.id),
        sourceIds: Array.from(memberSources),
        sourceCount: memberSources.size,
        updatedAt: new Date(latestTime).toISOString(),
        isMajor: memberSources.size >= 3,
      });
    }
  }

  clusters.sort((a, b) => b.sourceCount - a.sourceCount || b.updatedAt.localeCompare(a.updatedAt));
  return clusters;
}

async function fetchWithRetry(url, attempt = 0) {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), FETCH_TIMEOUT_MS);
  try {
    const res = await fetch(url, {
      signal: controller.signal,
      redirect: 'follow',
      headers: {
        'User-Agent': USER_AGENT,
        Accept: 'application/rss+xml, application/atom+xml, application/xml, text/xml;q=0.9, */*;q=0.8',
      },
    });
    if (!res.ok) {
      throw new Error(`HTTP ${res.status}`);
    }
    return await res.text();
  } catch (err) {
    if (attempt < MAX_RETRIES) {
      await new Promise((r) => setTimeout(r, 700 * (attempt + 1)));
      return fetchWithRetry(url, attempt + 1);
    }
    throw err;
  } finally {
    clearTimeout(timer);
  }
}

function parsePubDateMs(rawDate, nowMs) {
  if (!rawDate) return nowMs;
  const cleaned = String(rawDate).replace(/\s+/g, ' ').trim();
  const direct = Date.parse(cleaned);
  if (!Number.isNaN(direct)) return Math.min(direct, nowMs);
  // Handle Sixth Tone format like "2026 Dec 31 01:00:54 PST"
  const pstFixed = cleaned.replace(/\bPST\b/i, '-0800').replace(/\bPDT\b/i, '-0700').replace(/\bCST\b/i, '+0800');
  const retry = Date.parse(pstFixed);
  return Number.isNaN(retry) ? nowMs : Math.min(retry, nowMs);
}

export function parseFeedXml(xmlText, source, feed, nowMs = Date.now()) {
  const parsed = xmlParser.parse(xmlText);
  let rawItems = [];

  if (parsed?.rss?.channel?.item) {
    rawItems = [].concat(parsed.rss.channel.item);
  } else if (parsed?.feed?.entry) {
    rawItems = [].concat(parsed.feed.entry);
  } else if (parsed?.['rdf:RDF']?.item) {
    rawItems = [].concat(parsed['rdf:RDF'].item);
  }

  const cutoffMs = nowMs - MAX_ARTICLE_AGE_DAYS * 24 * 3600 * 1000;
  const results = [];
  const itemLang = detectFeedLanguage(source, feed);

  for (const item of rawItems) {
    if (!item || typeof item !== 'object') continue;
    const title = stripHtml(textOf(item.title));
    const url = extractLink(item);
    if (!title || !url || !/^https?:\/\//i.test(url)) continue;

    const rawDate =
      textOf(item.pubDate) ||
      textOf(item.published) ||
      textOf(item.updated) ||
      textOf(item['dc:date']) ||
      textOf(item['a10:updated']);

    const publishedMs = parsePubDateMs(rawDate, nowMs);
    if (publishedMs < cutoffMs) continue;

    const rawDesc =
      textOf(item.description) ||
      textOf(item.summary) ||
      textOf(item['content:encoded']) ||
      textOf(item.content);
    let summary = stripHtml(rawDesc);
    if (summary.length > 260) {
      summary = `${summary.slice(0, 257).trimEnd()}…`;
    }
    if (summary.toLowerCase() === title.toLowerCase()) {
      summary = '';
    }

    const rawCats = extractCategories(item);
    const contentType = classifyContentType(title, url, rawCats, feed.label);
    const imageUrl = extractImage(item);
    const author = stripHtml(textOf(item['dc:creator']) || textOf(item.author?.name || item.author));

    const id = `${source.id}-${crypto
      .createHash('sha1')
      .update(url)
      .digest('hex')
      .slice(0, 12)}`;

    results.push({
      id,
      sourceId: source.id,
      sourceName: source.name,
      sourceShortName: source.shortName,
      sourceZhName: source.zhName,
      country: source.country,
      countryZh: source.countryZh,
      region: source.region,
      language: itemLang,
      paywallType: source.paywallType,
      title,
      titleZh: null,
      summaryZh: null,
      translationMeta: null,
      summary,
      url,
      imageUrl,
      author: author || null,
      publishedAt: new Date(publishedMs).toISOString(),
      category: feed.category,
      feedLabel: feed.label,
      tags: rawCats.slice(0, 4),
      contentType,
      angleLabel: `${feed.label} · ${
        contentType === 'opinion' ? '评论专栏' : contentType === 'analysis' ? '深度分析' : '新闻报道'
      }`,
      isBreaking: isLikelyBreaking(title, publishedMs, nowMs),
      clusterId: null,
    });

    if (results.length >= MAX_ITEMS_PER_FEED) break;
  }

  return results;
}

async function runPool(tasks, concurrency) {
  const out = [];
  let idx = 0;
  async function worker() {
    while (idx < tasks.length) {
      const current = idx++;
      out[current] = await tasks[current]();
    }
  }
  await Promise.all(Array.from({ length: Math.min(concurrency, tasks.length) }, worker));
  return out;
}

async function loadExistingTranslationCache() {
  const cache = new Map();
  try {
    const prevRaw = await fs.readFile(path.join(DATA_DIR, 'latest.json'), 'utf8');
    const prev = JSON.parse(prevRaw);
    for (const a of prev.articles || []) {
      const lang = ['en', 'fr', 'de', 'es'].includes(a.language) ? a.language : 'en';
      if (a.title && a.titleZh) {
        cache.set(cacheKey(lang, a.title), a.titleZh);
      }
      if (a.summary && a.summaryZh) {
        cache.set(cacheKey(lang, a.summary), a.summaryZh);
      }
    }
  } catch {
    // First run or no prior cache
  }
  return cache;
}

async function translateArticlesAndClusters(articles, clusters, nowIso) {
  const existingCache = await loadExistingTranslationCache();
  const requests = [];

  for (const a of articles) {
    if (a.language === 'zh') continue;
    requests.push({ lang: a.language, text: a.title });
    if (a.summary) {
      requests.push({ lang: a.language, text: a.summary });
    }
  }

  const started = Date.now();
  const { cache, cacheHits, translatedFresh, batches } = await translateAllWithCache(
    requests,
    existingCache
  );

  let translatedTitles = 0;
  for (const a of articles) {
    if (a.language === 'zh') {
      a.titleZh = a.title;
      a.summaryZh = a.summary || null;
      a.translationMeta = {
        provider: '中文原版报道',
        translatedAt: nowIso,
      };
      translatedTitles++;
      continue;
    }
    const lang = ['en', 'fr', 'de', 'es'].includes(a.language) ? a.language : 'en';
    const tZh = cache.get(cacheKey(lang, a.title)) || null;
    const sZh = a.summary ? cache.get(cacheKey(lang, a.summary)) || null : null;

    if (tZh) {
      a.titleZh = tZh;
      a.summaryZh = sZh;
      a.translationMeta = {
        provider: 'Google 实时机器翻译（自动同步）',
        translatedAt: nowIso,
      };
      translatedTitles++;
    }
  }

  const articleById = new Map(articles.map((a) => [a.id, a]));
  for (const c of clusters) {
    const lead = articleById.get(c.articleIds[0]);
    if (lead?.titleZh) {
      c.titleZh = lead.titleZh;
    } else {
      const k = cacheKey('en', normalizeForCache(c.title));
      c.titleZh = cache.get(k) || null;
    }
  }

  console.log(
    `[GlobalNewsHub] Translation complete in ${((Date.now() - started) / 1000).toFixed(
      1
    )}s: ${translatedTitles}/${articles.length} headlines translated (cache hits: ${cacheHits}, fresh: ${translatedFresh}, batches: ${batches}).`
  );
}

async function main() {
  const now = new Date();
  const nowIso = now.toISOString();
  const todayStr = nowIso.slice(0, 10);
  const catalog = JSON.parse(await fs.readFile(CATALOG_PATH, 'utf8'));

  const feedJobs = [];
  for (const source of catalog) {
    if (source.status !== 'active' || !source.feeds.length) continue;
    for (const feed of source.feeds) {
      feedJobs.push({ source, feed });
    }
  }

  console.log(
    `[GlobalNewsHub] Syncing ${feedJobs.length} verified official RSS feeds across ${
      catalog.filter((s) => s.status === 'active').length
    } active outlets (${catalog.length} total in catalog)...`
  );

  const feedResults = await runPool(
    feedJobs.map(({ source, feed }) => async () => {
      const started = Date.now();
      try {
        const xml = await fetchWithRetry(feed.url);
        const items = parseFeedXml(xml, source, feed, now.getTime());
        return {
          sourceId: source.id,
          feedUrl: feed.url,
          label: feed.label,
          ok: items.length > 0,
          itemCount: items.length,
          latencyMs: Date.now() - started,
          error: items.length === 0 ? 'No recent items in 14d window' : null,
          items,
        };
      } catch (err) {
        return {
          sourceId: source.id,
          feedUrl: feed.url,
          label: feed.label,
          ok: false,
          itemCount: 0,
          latencyMs: Date.now() - started,
          error: err instanceof Error ? err.message : String(err),
          items: [],
        };
      }
    }),
    CONCURRENCY
  );

  const seenUrls = new Set();
  const seenSourceTitles = new Set();
  const articles = [];

  for (const r of feedResults) {
    for (const item of r.items) {
      const cleanUrl = item.url.split('?')[0].replace(/\/$/, '').toLowerCase();
      const titleKey = `${item.sourceId}::${item.title.toLowerCase().replace(/[^\p{L}\p{N}]+/gu, '')}`;
      if (seenUrls.has(cleanUrl) || seenSourceTitles.has(titleKey)) continue;
      seenUrls.add(cleanUrl);
      seenSourceTitles.add(titleKey);
      articles.push(item);
    }
  }

  articles.sort((a, b) => b.publishedAt.localeCompare(a.publishedAt));

  const sourceStatuses = catalog.map((source) => {
    const checks = feedResults.filter((r) => r.sourceId === source.id);
    const okChecks = checks.filter((c) => c.ok);
    const fetchedCount = articles.filter((a) => a.sourceId === source.id).length;

    let runtimeStatus = source.status;
    if (source.status === 'active') {
      if (okChecks.length === 0) runtimeStatus = 'degraded';
      else if (okChecks.length < checks.length) runtimeStatus = 'partial';
    }

    return {
      ...source,
      runtimeStatus,
      lastVerifiedAt: nowIso,
      activeFeedCount: okChecks.length,
      totalFeedCount: source.feeds.length,
      articleCount: fetchedCount,
      feedHealth: checks.map((c) => ({
        label: c.label,
        url: c.feedUrl,
        ok: c.ok,
        itemCount: c.itemCount,
        latencyMs: c.latencyMs,
        error: c.error,
      })),
    };
  });

  const clusters = clusterArticles(articles);

  if (!VERIFY_ONLY && !SKIP_TRANSLATE) {
    await translateArticlesAndClusters(articles, clusters, nowIso);
  }

  const okFeeds = feedResults.filter((r) => r.ok).length;
  console.log(
    `[GlobalNewsHub] Done: ${okFeeds}/${feedResults.length} feeds succeeded, ${articles.length} unique articles, ${clusters.length} multi-outlet event clusters.`
  );

  if (VERIFY_ONLY) {
    for (const s of sourceStatuses) {
      console.log(
        `  [${s.runtimeStatus.padEnd(11)}] ${s.name.padEnd(24)} (${s.activeFeedCount}/${s.totalFeedCount} feeds, ${s.articleCount} articles)`
      );
    }
    return;
  }

  await fs.mkdir(ARCHIVES_DIR, { recursive: true });

  const snapshot = {
    schemaVersion: 1,
    mode: 'live',
    isDemo: false,
    generatedAt: nowIso,
    date: todayStr,
    stats: {
      totalOutlets: catalog.length,
      activeOutlets: sourceStatuses.filter(
        (s) => s.runtimeStatus === 'active' || s.runtimeStatus === 'partial'
      ).length,
      unavailableOutlets: sourceStatuses.filter((s) => s.status === 'unavailable').length,
      feedsSucceeded: okFeeds,
      feedsAttempted: feedResults.length,
      articleCount: articles.length,
      clusterCount: clusters.length,
      translatedCount: articles.filter((a) => Boolean(a.titleZh)).length,
    },
    articles,
    clusters,
  };

  await fs.writeFile(
    path.join(DATA_DIR, 'sources.json'),
    JSON.stringify(
      {
        schemaVersion: 1,
        updatedAt: nowIso,
        sources: sourceStatuses,
      },
      null,
      2
    )
  );

  await fs.writeFile(path.join(DATA_DIR, 'latest.json'), JSON.stringify(snapshot, null, 2));
  await fs.writeFile(
    path.join(ARCHIVES_DIR, `${todayStr}.json`),
    JSON.stringify(snapshot, null, 2)
  );

  const files = (await fs.readdir(ARCHIVES_DIR))
    .filter((f) => /^\d{4}-\d{2}-\d{2}\.json$/.test(f))
    .sort()
    .reverse();

  const keptFiles = files.slice(0, MAX_ARCHIVE_DAYS);
  for (const stale of files.slice(MAX_ARCHIVE_DAYS)) {
    await fs.unlink(path.join(ARCHIVES_DIR, stale)).catch(() => {});
  }

  const archiveEntries = [];
  for (const file of keptFiles) {
    const raw = JSON.parse(await fs.readFile(path.join(ARCHIVES_DIR, file), 'utf8'));
    archiveEntries.push({
      date: raw.date || file.replace('.json', ''),
      generatedAt: raw.generatedAt,
      articleCount: raw.articles?.length || 0,
      clusterCount: raw.clusters?.length || 0,
      topHeadline: raw.articles?.[0]?.title || '',
      topHeadlineZh: raw.articles?.[0]?.titleZh || null,
      file: `./data/archives/${file}`,
    });
  }

  await fs.writeFile(
    path.join(ARCHIVES_DIR, 'index.json'),
    JSON.stringify({ schemaVersion: 1, updatedAt: nowIso, archives: archiveEntries }, null, 2)
  );

  console.log(
    `[GlobalNewsHub] Wrote public/data/latest.json, sources.json, and archive ${todayStr}.json`
  );
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  main().catch((err) => {
    console.error('[GlobalNewsHub] Fatal sync error:', err);
    process.exit(1);
  });
}
