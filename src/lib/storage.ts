import type {
  ClusterOverrideState,
  DataMode,
  NewsArticle,
  NewsSnapshot,
  ReadingHistoryEntry,
  ThemeMode,
  TrackedEvent,
  TranslationMeta,
  TranslationSettings,
} from '../types/news';

const STORAGE_KEYS = {
  STATE: 'gnh_user_state_v1',
  LIVE_CACHE: 'gnh_live_snapshot_cache_v1',
  LOCAL_ARCHIVES: 'gnh_local_archives_v1',
  TRANSLATIONS: 'gnh_translation_cache_v1',
} as const;

export interface CachedTranslation {
  titleZh: string;
  summaryZh?: string | null;
  meta: TranslationMeta;
}

export interface UserPersistedState {
  version: 1;
  theme: ThemeMode;
  dataMode: DataMode;
  bookmarks: Record<string, NewsArticle>;
  readIds: string[];
  history: ReadingHistoryEntry[];
  trackedEvents: TrackedEvent[];
  clusterOverrides: ClusterOverrideState;
  translationSettings: TranslationSettings;
}

export const DEFAULT_USER_STATE: UserPersistedState = {
  version: 1,
  theme: 'system',
  dataMode: 'live',
  bookmarks: {},
  readIds: [],
  history: [],
  trackedEvents: [],
  clusterOverrides: {
    articleAssignments: {},
    renamedClusters: {},
    customClusters: [],
  },
  translationSettings: {
    mode: 'bilingual-zh-first',
    providerType: 'libretranslate',
    endpointUrl: '',
    apiKey: '',
    model: 'gpt-4o-mini',
  },
};

function hasStorage(): boolean {
  try {
    return typeof window !== 'undefined' && typeof window.localStorage !== 'undefined';
  } catch {
    return false;
  }
}

export function loadUserState(): UserPersistedState {
  if (!hasStorage()) return structuredClone(DEFAULT_USER_STATE);
  try {
    const raw = window.localStorage.getItem(STORAGE_KEYS.STATE);
    if (!raw) return structuredClone(DEFAULT_USER_STATE);
    const parsed = JSON.parse(raw) as Partial<UserPersistedState>;
    return {
      version: 1,
      theme: parsed.theme ?? DEFAULT_USER_STATE.theme,
      dataMode: parsed.dataMode ?? DEFAULT_USER_STATE.dataMode,
      bookmarks: parsed.bookmarks && typeof parsed.bookmarks === 'object' ? parsed.bookmarks : {},
      readIds: Array.isArray(parsed.readIds) ? parsed.readIds : [],
      history: Array.isArray(parsed.history) ? parsed.history.slice(0, 200) : [],
      trackedEvents: Array.isArray(parsed.trackedEvents) ? parsed.trackedEvents : [],
      clusterOverrides: {
        articleAssignments: parsed.clusterOverrides?.articleAssignments ?? {},
        renamedClusters: parsed.clusterOverrides?.renamedClusters ?? {},
        customClusters: Array.isArray(parsed.clusterOverrides?.customClusters)
          ? parsed.clusterOverrides.customClusters
          : [],
      },
      translationSettings: {
        ...DEFAULT_USER_STATE.translationSettings,
        ...(parsed.translationSettings ?? {}),
        // Migrate legacy v1 'glossary' mode to full bilingual Chinese-first live mode
        mode:
          (parsed.translationSettings?.mode as string) === 'glossary' ||
          !parsed.translationSettings?.mode
            ? 'bilingual-zh-first'
            : parsed.translationSettings.mode,
      },
    };
  } catch {
    return structuredClone(DEFAULT_USER_STATE);
  }
}

export function saveUserState(state: UserPersistedState): void {
  if (!hasStorage()) return;
  try {
    const trimmed: UserPersistedState = {
      ...state,
      readIds: state.readIds.slice(-1500),
      history: state.history.slice(0, 200),
    };
    window.localStorage.setItem(STORAGE_KEYS.STATE, JSON.stringify(trimmed));
  } catch {
    // Ignore quota errors gracefully
  }
}

export function saveCachedLiveSnapshot(snapshot: NewsSnapshot): void {
  if (!hasStorage() || snapshot.isDemo) return;
  try {
    window.localStorage.setItem(
      STORAGE_KEYS.LIVE_CACHE,
      JSON.stringify({ savedAt: new Date().toISOString(), snapshot })
    );
    // Also persist into local daily archive map (keep up to 14 days in localStorage)
    const rawArch = window.localStorage.getItem(STORAGE_KEYS.LOCAL_ARCHIVES);
    const map: Record<string, NewsSnapshot> = rawArch ? JSON.parse(rawArch) : {};
    map[snapshot.date] = snapshot;
    const dates = Object.keys(map).sort().reverse().slice(0, 10);
    const compact: Record<string, NewsSnapshot> = {};
    for (const d of dates) compact[d] = map[d];
    window.localStorage.setItem(STORAGE_KEYS.LOCAL_ARCHIVES, JSON.stringify(compact));
  } catch {
    // Storage quota exceeded: keep live cache only
    try {
      window.localStorage.removeItem(STORAGE_KEYS.LOCAL_ARCHIVES);
    } catch {
      // ignore
    }
  }
}

export function loadCachedLiveSnapshot(): { savedAt: string; snapshot: NewsSnapshot } | null {
  if (!hasStorage()) return null;
  try {
    const raw = window.localStorage.getItem(STORAGE_KEYS.LIVE_CACHE);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as { savedAt: string; snapshot: NewsSnapshot };
    if (!parsed?.snapshot?.articles) return null;
    return parsed;
  } catch {
    return null;
  }
}

export function loadLocalArchiveMap(): Record<string, NewsSnapshot> {
  if (!hasStorage()) return {};
  try {
    const raw = window.localStorage.getItem(STORAGE_KEYS.LOCAL_ARCHIVES);
    if (!raw) return {};
    return JSON.parse(raw) as Record<string, NewsSnapshot>;
  } catch {
    return {};
  }
}

export function loadTranslationCache(): Record<string, CachedTranslation> {
  if (!hasStorage()) return {};
  try {
    const raw = window.localStorage.getItem(STORAGE_KEYS.TRANSLATIONS);
    if (!raw) return {};
    return JSON.parse(raw) as Record<string, CachedTranslation>;
  } catch {
    return {};
  }
}

export function saveTranslationCache(cache: Record<string, CachedTranslation>): void {
  if (!hasStorage()) return;
  try {
    const entries = Object.entries(cache).slice(-500);
    window.localStorage.setItem(STORAGE_KEYS.TRANSLATIONS, JSON.stringify(Object.fromEntries(entries)));
  } catch {
    // ignore
  }
}

export function getCacheStats(): {
  liveCachedAt: string | null;
  localArchiveDates: string[];
  translationCount: number;
  approxKB: number;
} {
  if (!hasStorage()) {
    return { liveCachedAt: null, localArchiveDates: [], translationCount: 0, approxKB: 0 };
  }
  const live = loadCachedLiveSnapshot();
  const archives = loadLocalArchiveMap();
  const translations = loadTranslationCache();
  let bytes = 0;
  for (const k of Object.values(STORAGE_KEYS)) {
    const v = window.localStorage.getItem(k);
    if (v) bytes += v.length * 2;
  }
  return {
    liveCachedAt: live?.savedAt ?? null,
    localArchiveDates: Object.keys(archives).sort().reverse(),
    translationCount: Object.keys(translations).length,
    approxKB: Math.round(bytes / 1024),
  };
}

export function clearNewsCaches(): void {
  if (!hasStorage()) return;
  window.localStorage.removeItem(STORAGE_KEYS.LIVE_CACHE);
  window.localStorage.removeItem(STORAGE_KEYS.LOCAL_ARCHIVES);
  window.localStorage.removeItem(STORAGE_KEYS.TRANSLATIONS);
}
