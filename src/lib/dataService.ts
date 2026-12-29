import type {
  ArchiveIndexEntry,
  ArchiveIndexPayload,
  DataMode,
  NewsSnapshot,
  SourcesPayload,
} from '../types/news';
import {
  loadCachedLiveSnapshot,
  loadLocalArchiveMap,
  saveCachedLiveSnapshot,
} from './storage';

const RETRY_DELAYS_MS = [500, 1200];

async function fetchJsonWithRetry<T>(url: string, bypassCache = false): Promise<T> {
  const finalUrl = bypassCache
    ? `${url}${url.includes('?') ? '&' : '?'}t=${Date.now()}`
    : url;

  let lastError: unknown;
  for (let attempt = 0; attempt <= RETRY_DELAYS_MS.length; attempt++) {
    try {
      const res = await fetch(finalUrl, {
        cache: bypassCache ? 'no-store' : 'default',
        headers: { Accept: 'application/json' },
      });
      if (!res.ok) {
        throw new Error(`HTTP ${res.status} (${url})`);
      }
      return (await res.json()) as T;
    } catch (err) {
      lastError = err;
      if (attempt < RETRY_DELAYS_MS.length) {
        await new Promise((resolve) => setTimeout(resolve, RETRY_DELAYS_MS[attempt]));
      }
    }
  }
  throw lastError instanceof Error ? lastError : new Error(String(lastError));
}

export interface SnapshotLoadResult {
  snapshot: NewsSnapshot;
  fromOfflineCache: boolean;
  warning: string | null;
}

export async function loadSnapshot(
  mode: DataMode,
  options: { forceRefresh?: boolean } = {}
): Promise<SnapshotLoadResult> {
  if (mode === 'demo') {
    const demo = await fetchJsonWithRetry<NewsSnapshot>('./data/demo.json', options.forceRefresh);
    return {
      snapshot: { ...demo, mode: 'demo', isDemo: true },
      fromOfflineCache: false,
      warning: null,
    };
  }

  try {
    const live = await fetchJsonWithRetry<NewsSnapshot>('./data/latest.json', options.forceRefresh);
    saveCachedLiveSnapshot(live);
    return {
      snapshot: { ...live, mode: 'live', isDemo: false },
      fromOfflineCache: false,
      warning: null,
    };
  } catch (err) {
    const cached = loadCachedLiveSnapshot();
    if (cached) {
      return {
        snapshot: { ...cached.snapshot, mode: 'live', isDemo: false },
        fromOfflineCache: true,
        warning: `当前处于离线或数据刷新失败，已加载本地缓存（缓存时间 ${new Date(
          cached.savedAt
        ).toLocaleString('zh-CN')}）。`,
      };
    }
    throw err;
  }
}

export async function loadSourcesCatalog(forceRefresh = false): Promise<SourcesPayload> {
  return fetchJsonWithRetry<SourcesPayload>('./data/sources.json', forceRefresh);
}

export async function loadArchiveIndex(forceRefresh = false): Promise<ArchiveIndexEntry[]> {
  const localMap = loadLocalArchiveMap();
  let remoteEntries: ArchiveIndexEntry[] = [];

  try {
    const payload = await fetchJsonWithRetry<ArchiveIndexPayload>(
      './data/archives/index.json',
      forceRefresh
    );
    remoteEntries = payload.archives || [];
  } catch {
    // Offline fallback uses locally cached daily snapshots
  }

  const byDate = new Map<string, ArchiveIndexEntry>();
  for (const entry of remoteEntries) {
    byDate.set(entry.date, entry);
  }
  for (const [date, snap] of Object.entries(localMap)) {
    if (!byDate.has(date)) {
      byDate.set(date, {
        date,
        generatedAt: snap.generatedAt,
        articleCount: snap.articles.length,
        clusterCount: snap.clusters.length,
        topHeadline: snap.articles[0]?.title || '',
        file: '',
        isLocalOnly: true,
      });
    }
  }

  return Array.from(byDate.values()).sort((a, b) => b.date.localeCompare(a.date));
}

export async function loadArchiveByDate(entry: ArchiveIndexEntry): Promise<NewsSnapshot> {
  const localMap = loadLocalArchiveMap();
  if (entry.isLocalOnly && localMap[entry.date]) {
    return localMap[entry.date];
  }
  try {
    return await fetchJsonWithRetry<NewsSnapshot>(entry.file);
  } catch (err) {
    if (localMap[entry.date]) return localMap[entry.date];
    throw err;
  }
}
