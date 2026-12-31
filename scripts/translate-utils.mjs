// Real-time Chinese translation utility with language-grouped batching,
// alignment verification, recursive split fallback, and incremental cache reuse.

const GOOGLE_ENDPOINT = 'https://translate.googleapis.com/translate_a/single';
const USER_AGENT =
  'GlobalNewsHub/1.1 (+https://xiaguowei-simon.github.io/global-news-hub/; rss-bilingual-reader)';

const BATCH_MAX_CHARS = 2200;
const BATCH_MAX_ITEMS = 18;
const CONCURRENCY = 4;
const REQUEST_TIMEOUT_MS = 12000;
const MAX_RETRIES = 2;

export function normalizeForCache(text) {
  return String(text || '')
    .replace(/\s+/g, ' ')
    .trim();
}

export function cacheKey(lang, text) {
  return `${lang || 'auto'}::${normalizeForCache(text)}`;
}

export function isAlreadyChinese(text) {
  const clean = normalizeForCache(text);
  if (!clean) return true;
  const zhChars = (clean.match(/[\u4e00-\u9fff]/g) || []).length;
  return zhChars / clean.length >= 0.35;
}

async function callGoogleTranslate(text, sourceLang = 'auto', attempt = 0) {
  const sl = ['en', 'fr', 'de', 'es'].includes(sourceLang) ? sourceLang : 'auto';
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), REQUEST_TIMEOUT_MS);

  try {
    const url = `${GOOGLE_ENDPOINT}?client=gtx&sl=${encodeURIComponent(sl)}&tl=zh-CN&dt=t`;
    const body = new URLSearchParams({ q: text }).toString();
    const res = await fetch(url, {
      method: 'POST',
      signal: controller.signal,
      headers: {
        'User-Agent': USER_AGENT,
        'Content-Type': 'application/x-www-form-urlencoded;charset=UTF-8',
      },
      body,
    });

    if (!res.ok) {
      throw new Error(`HTTP ${res.status}`);
    }

    const data = await res.json();
    if (!Array.isArray(data) || !Array.isArray(data[0])) {
      throw new Error('Unexpected translate response shape');
    }

    return data[0]
      .map((seg) => (Array.isArray(seg) && typeof seg[0] === 'string' ? seg[0] : ''))
      .join('');
  } catch (err) {
    if (attempt < MAX_RETRIES) {
      await new Promise((r) => setTimeout(r, 500 * (attempt + 1)));
      return callGoogleTranslate(text, sourceLang, attempt + 1);
    }
    throw err;
  } finally {
    clearTimeout(timer);
  }
}

async function callMyMemoryFallback(text, sourceLang = 'en') {
  const sl = ['en', 'fr', 'de', 'es'].includes(sourceLang) ? sourceLang : 'en';
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), REQUEST_TIMEOUT_MS);
  try {
    const url = `https://api.mymemory.translated.net/get?q=${encodeURIComponent(
      text.slice(0, 480)
    )}&langpair=${sl}|zh-CN`;
    const res = await fetch(url, {
      signal: controller.signal,
      headers: { 'User-Agent': USER_AGENT },
    });
    if (!res.ok) return null;
    const data = await res.json();
    const translated = data?.responseData?.translatedText;
    if (typeof translated === 'string' && translated.trim() && !/MYMEMORY WARNING/i.test(translated)) {
      return translated.trim();
    }
    return null;
  } catch {
    return null;
  } finally {
    clearTimeout(timer);
  }
}

/**
 * Translates an array of single-line strings (same source language) with exact
 * 1-to-1 line alignment. If a batch returns mismatched line count, recursively
 * splits down to single-item calls so misalignment is impossible.
 */
async function translateExactChunk(lines, sourceLang) {
  if (lines.length === 0) return [];
  const sanitized = lines.map((l) => normalizeForCache(l));

  if (sanitized.length === 1) {
    const single = sanitized[0];
    if (!single || isAlreadyChinese(single)) return [single];
    try {
      const out = await callGoogleTranslate(single, sourceLang);
      return [normalizeForCache(out)];
    } catch {
      const fallback = await callMyMemoryFallback(single, sourceLang);
      return [fallback ? normalizeForCache(fallback) : null];
    }
  }

  try {
    const joined = sanitized.join('\n');
    const out = await callGoogleTranslate(joined, sourceLang);
    const split = out
      .replace(/\r\n/g, '\n')
      .split('\n')
      .map((s) => s.trim())
      .filter((s, idx, arr) => !(s === '' && idx === arr.length - 1));

    if (split.length === sanitized.length && split.every((s) => s.length > 0)) {
      return split;
    }
  } catch {
    // Fall through to recursive split
  }

  const mid = Math.ceil(sanitized.length / 2);
  const left = await translateExactChunk(sanitized.slice(0, mid), sourceLang);
  const right = await translateExactChunk(sanitized.slice(mid), sourceLang);
  return [...left, ...right];
}

function buildChunks(items) {
  const chunks = [];
  let cur = [];
  let curChars = 0;

  for (const item of items) {
    const len = item.text.length + 2;
    if (cur.length > 0 && (cur.length >= BATCH_MAX_ITEMS || curChars + len > BATCH_MAX_CHARS)) {
      chunks.push(cur);
      cur = [];
      curChars = 0;
    }
    cur.push(item);
    curChars += len;
  }
  if (cur.length > 0) chunks.push(cur);
  return chunks;
}

async function runPool(tasks, concurrency) {
  let idx = 0;
  async function worker() {
    while (idx < tasks.length) {
      const i = idx++;
      await tasks[i]();
    }
  }
  await Promise.all(Array.from({ length: Math.min(concurrency, tasks.length) }, worker));
}

/**
 * Translates all items ({ lang, text }) using an optional existing cache Map.
 * Mutates and returns the cache Map with newly translated entries.
 */
export async function translateAllWithCache(requests, existingCache = new Map()) {
  const byLang = new Map();
  const seenKeys = new Set();
  let cacheHits = 0;

  for (const req of requests) {
    const clean = normalizeForCache(req.text);
    if (!clean) continue;
    const lang = ['en', 'fr', 'de', 'es'].includes(req.lang) ? req.lang : 'en';
    const k = cacheKey(lang, clean);
    if (seenKeys.has(k)) continue;
    seenKeys.add(k);

    if (existingCache.has(k)) {
      cacheHits++;
      continue;
    }
    if (isAlreadyChinese(clean)) {
      existingCache.set(k, clean);
      continue;
    }

    if (!byLang.has(lang)) byLang.set(lang, []);
    byLang.get(lang).push({ key: k, text: clean, lang });
  }

  const jobs = [];
  for (const [lang, items] of byLang.entries()) {
    const chunks = buildChunks(items);
    for (const chunk of chunks) {
      jobs.push(async () => {
        const translated = await translateExactChunk(
          chunk.map((c) => c.text),
          lang
        );
        for (let i = 0; i < chunk.length; i++) {
          if (translated[i]) {
            existingCache.set(chunk[i].key, translated[i]);
          }
        }
      });
    }
  }

  await runPool(jobs, CONCURRENCY);

  return {
    cache: existingCache,
    cacheHits,
    translatedFresh: seenKeys.size - cacheHits,
    batches: jobs.length,
  };
}
