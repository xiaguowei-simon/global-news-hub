import { useCallback, useEffect, useMemo, useState } from 'react';
import { AlertCircle, Loader2, RefreshCw } from 'lucide-react';
import type {
  AppView,
  ArchiveIndexEntry,
  CategoryId,
  DataMode,
  EventCluster,
  MediaSource,
  NewsArticle,
  NewsSnapshot,
} from './types/news';
import {
  clearNewsCaches,
  getCacheStats,
  loadTranslationCache,
  loadUserState,
  saveTranslationCache,
  saveUserState,
  type CachedTranslation,
  type UserPersistedState,
} from './lib/storage';
import {
  loadArchiveByDate,
  loadArchiveIndex,
  loadSnapshot,
  loadSourcesCatalog,
} from './lib/dataService';
import { resolveClustersWithOverrides } from './lib/clustering';
import { translateArticleRealtime } from './lib/translation';
import { Header } from './components/Header';
import { FilterBar, INITIAL_FILTERS, type FilterState } from './components/FilterBar';
import { FrontPageView } from './components/FrontPageView';
import { ClusterCompareView } from './components/ClusterCompareView';
import { ClusterAssignModal } from './components/ClusterAssignModal';
import { EventTrackerView } from './components/EventTrackerView';
import { ArchiveView } from './components/ArchiveView';
import { SourcesDirectoryView } from './components/SourcesDirectoryView';
import { HistoryView, SavedView } from './components/SavedAndHistoryView';
import { SettingsModal } from './components/SettingsModal';

interface BeforeInstallPromptEvent extends Event {
  prompt: () => Promise<void>;
  userChoice: Promise<{ outcome: 'accepted' | 'dismissed' }>;
}

export function App() {
  const [userState, setUserState] = useState<UserPersistedState>(() => loadUserState());
  const [translationCache, setTranslationCache] = useState<Record<string, CachedTranslation>>(() =>
    loadTranslationCache()
  );

  const [activeView, setActiveView] = useState<AppView>('frontpage');
  const [filters, setFilters] = useState<FilterState>(INITIAL_FILTERS);

  const [snapshot, setSnapshot] = useState<NewsSnapshot | null>(null);
  const [sources, setSources] = useState<MediaSource[]>([]);
  const [sourcesUpdatedAt, setSourcesUpdatedAt] = useState<string | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [isRefreshing, setIsRefreshing] = useState(false);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [fromOfflineCache, setFromOfflineCache] = useState(false);
  const [warningMessage, setWarningMessage] = useState<string | null>(null);

  // Archives state
  const [archives, setArchives] = useState<ArchiveIndexEntry[]>([]);
  const [selectedArchiveDate, setSelectedArchiveDate] = useState<string | null>(null);
  const [loadedArchive, setLoadedArchive] = useState<NewsSnapshot | null>(null);
  const [isLoadingArchive, setIsLoadingArchive] = useState(false);

  // Modals & Cluster selection
  const [selectedClusterId, setSelectedClusterId] = useState<string | null>(null);
  const [assignModalArticle, setAssignModalArticle] = useState<NewsArticle | null>(null);
  const [settingsOpen, setSettingsOpen] = useState(false);
  const [cacheStats, setCacheStats] = useState(() => getCacheStats());

  // PWA Install Prompt
  const [installPrompt, setInstallPrompt] = useState<BeforeInstallPromptEvent | null>(null);

  // Persist user state
  useEffect(() => {
    saveUserState(userState);
  }, [userState]);

  // Theme handling
  const [systemDark, setSystemDark] = useState(() =>
    typeof window !== 'undefined' && window.matchMedia
      ? window.matchMedia('(prefers-color-scheme: dark)').matches
      : false
  );

  useEffect(() => {
    if (typeof window === 'undefined' || !window.matchMedia) return;
    const mq = window.matchMedia('(prefers-color-scheme: dark)');
    const listener = (e: MediaQueryListEvent) => setSystemDark(e.matches);
    mq.addEventListener('change', listener);
    return () => mq.removeEventListener('change', listener);
  }, []);

  const effectiveDark =
    userState.theme === 'dark' || (userState.theme === 'system' && systemDark);

  useEffect(() => {
    document.documentElement.classList.toggle('dark', effectiveDark);
  }, [effectiveDark]);

  // PWA beforeinstallprompt listener
  useEffect(() => {
    const handler = (e: Event) => {
      e.preventDefault();
      setInstallPrompt(e as BeforeInstallPromptEvent);
    };
    window.addEventListener('beforeinstallprompt', handler);
    return () => window.removeEventListener('beforeinstallprompt', handler);
  }, []);

  const fetchAllData = useCallback(
    async (mode: DataMode, forceRefresh = false) => {
      if (forceRefresh) setIsRefreshing(true);
      else setIsLoading(true);
      setLoadError(null);

      try {
        const [snapRes, srcRes, archList] = await Promise.all([
          loadSnapshot(mode, { forceRefresh }),
          loadSourcesCatalog(forceRefresh).catch(() => null),
          loadArchiveIndex(forceRefresh).catch(() => []),
        ]);

        setSnapshot(snapRes.snapshot);
        setFromOfflineCache(snapRes.fromOfflineCache);
        setWarningMessage(snapRes.warning);

        if (srcRes) {
          setSources(srcRes.sources);
          setSourcesUpdatedAt(srcRes.updatedAt);
        }
        setArchives(archList);
        setCacheStats(getCacheStats());
      } catch (err) {
        setLoadError(
          err instanceof Error
            ? `加载新闻数据失败：${err.message}`
            : '无法加载新闻数据，请检查网络连接或切换至演示数据模式。'
        );
      } finally {
        setIsLoading(false);
        setIsRefreshing(false);
      }
    },
    []
  );

  useEffect(() => {
    fetchAllData(userState.dataMode, false);
  }, [userState.dataMode, fetchAllData]);

  // Resolve clusters with user's manual overrides
  const resolved = useMemo(() => {
    if (!snapshot) {
      return {
        articles: [] as NewsArticle[],
        clusters: [] as EventCluster[],
        clusterById: {} as Record<string, EventCluster>,
        articlesByClusterId: {} as Record<string, NewsArticle[]>,
      };
    }
    return resolveClustersWithOverrides(
      snapshot.articles,
      snapshot.clusters,
      userState.clusterOverrides
    );
  }, [snapshot, userState.clusterOverrides]);

  const readIdSet = useMemo(() => new Set(userState.readIds), [userState.readIds]);

  const isFiltered =
    Boolean(filters.query.trim()) ||
    filters.category !== 'all' ||
    filters.region !== 'all' ||
    filters.country !== 'all' ||
    filters.sourceId !== 'all' ||
    filters.contentType !== 'all' ||
    filters.unreadOnly;

  const filteredArticles = useMemo(() => {
    const q = filters.query.trim().toLowerCase();
    return resolved.articles.filter((a) => {
      if (filters.category !== 'all' && a.category !== filters.category) return false;
      if (filters.region !== 'all' && a.region !== filters.region) return false;
      if (filters.country !== 'all' && a.country !== filters.country) return false;
      if (filters.sourceId !== 'all' && a.sourceId !== filters.sourceId) return false;
      if (filters.contentType !== 'all' && a.contentType !== filters.contentType) return false;
      if (filters.unreadOnly && readIdSet.has(a.id)) return false;

      if (q) {
        const cachedZh = translationCache[a.id]?.titleZh || '';
        const cachedSumZh = translationCache[a.id]?.summaryZh || '';
        const haystack = `${a.title} ${a.titleZh || ''} ${cachedZh} ${a.summary} ${a.summaryZh || ''} ${cachedSumZh} ${a.sourceName} ${a.sourceZhName} ${a.tags.join(' ')}`.toLowerCase();
        if (!haystack.includes(q)) return false;
      }
      return true;
    });
  }, [resolved.articles, filters, readIdSet, translationCache]);

  // Handlers
  const handleToggleTheme = () => {
    setUserState((prev) => ({
      ...prev,
      theme: effectiveDark ? 'light' : 'dark',
    }));
  };

  const handleChangeDataMode = (mode: DataMode) => {
    setUserState((prev) => ({ ...prev, dataMode: mode }));
  };

  const handleToggleBookmark = (article: NewsArticle) => {
    setUserState((prev) => {
      const next = { ...prev.bookmarks };
      if (next[article.id]) delete next[article.id];
      else next[article.id] = article;
      return { ...prev, bookmarks: next };
    });
  };

  const handleToggleRead = (articleId: string) => {
    setUserState((prev) => {
      const exists = prev.readIds.includes(articleId);
      const readIds = exists
        ? prev.readIds.filter((id) => id !== articleId)
        : [...prev.readIds, articleId];
      return { ...prev, readIds };
    });
  };

  const handleCycleTranslationMode = () => {
    setUserState((prev) => {
      const order: Array<UserPersistedState['translationSettings']['mode']> = [
        'bilingual-zh-first',
        'bilingual-en-first',
        'off',
      ];
      const curIdx = order.indexOf(prev.translationSettings.mode);
      const nextMode = order[(curIdx + 1) % order.length];
      return {
        ...prev,
        translationSettings: { ...prev.translationSettings, mode: nextMode },
      };
    });
  };

  const handleOpenArticle = (article: NewsArticle) => {
    setUserState((prev) => {
      const readIds = prev.readIds.includes(article.id)
        ? prev.readIds
        : [...prev.readIds, article.id];
      const filteredHistory = prev.history.filter((h) => h.articleId !== article.id);
      const entry = {
        articleId: article.id,
        title: article.title,
        titleZh: translationCache[article.id]?.titleZh ?? article.titleZh ?? null,
        sourceName: article.sourceName,
        sourceShortName: article.sourceShortName,
        category: article.category,
        url: article.url,
        readAt: new Date().toISOString(),
      };
      return {
        ...prev,
        readIds,
        history: [entry, ...filteredHistory].slice(0, 200),
      };
    });
  };

  const handleOpenCluster = (clusterId: string) => {
    setSelectedClusterId(clusterId);
    setActiveView('clusters');
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const handleRenameCluster = (clusterId: string, newTitle: string) => {
    setUserState((prev) => ({
      ...prev,
      clusterOverrides: {
        ...prev.clusterOverrides,
        renamedClusters: {
          ...prev.clusterOverrides.renamedClusters,
          [clusterId]: newTitle,
        },
      },
    }));
  };

  const handleAssignArticleToCluster = (articleId: string, clusterId: string | null) => {
    setUserState((prev) => ({
      ...prev,
      clusterOverrides: {
        ...prev.clusterOverrides,
        articleAssignments: {
          ...prev.clusterOverrides.articleAssignments,
          [articleId]: clusterId,
        },
      },
    }));
  };

  const handleCreateCustomCluster = (
    title: string,
    category: CategoryId,
    keywords: string[],
    assignArticleId?: string
  ) => {
    const id = `custom-${Date.now().toString(36)}`;
    setUserState((prev) => ({
      ...prev,
      clusterOverrides: {
        ...prev.clusterOverrides,
        customClusters: [
          { id, title, category, keywords, createdAt: new Date().toISOString() },
          ...prev.clusterOverrides.customClusters,
        ],
        articleAssignments: assignArticleId
          ? { ...prev.clusterOverrides.articleAssignments, [assignArticleId]: id }
          : prev.clusterOverrides.articleAssignments,
      },
    }));
    setSelectedClusterId(id);
  };

  const handleAddTrackedEvent = (title: string, keywords: string[], notes: string) => {
    setUserState((prev) => ({
      ...prev,
      trackedEvents: [
        {
          id: `trk-${Date.now().toString(36)}`,
          title,
          keywords,
          linkedClusterId: null,
          notes,
          createdAt: new Date().toISOString(),
        },
        ...prev.trackedEvents,
      ],
    }));
  };

  const handleTrackCluster = (cluster: EventCluster) => {
    setUserState((prev) => {
      if (prev.trackedEvents.some((t) => t.linkedClusterId === cluster.id)) return prev;
      return {
        ...prev,
        trackedEvents: [
          {
            id: `trk-${Date.now().toString(36)}`,
            title: cluster.title,
            keywords: cluster.keywords.length > 0 ? cluster.keywords : [cluster.title.slice(0, 24)],
            linkedClusterId: cluster.id,
            notes: `来自多源对比事件组（${cluster.sourceCount} 家媒体）`,
            createdAt: new Date().toISOString(),
          },
          ...prev.trackedEvents,
        ],
      };
    });
  };

  const handleRemoveTrackedEvent = (id: string) => {
    setUserState((prev) => ({
      ...prev,
      trackedEvents: prev.trackedEvents.filter((t) => t.id !== id),
    }));
  };

  const handleSelectArchive = async (entry: ArchiveIndexEntry) => {
    setSelectedArchiveDate(entry.date);
    setIsLoadingArchive(true);
    try {
      const snap = await loadArchiveByDate(entry);
      setLoadedArchive(snap);
    } catch {
      setLoadedArchive(null);
    } finally {
      setIsLoadingArchive(false);
    }
  };

  const handleRequestTranslate = useCallback(
    async (article: NewsArticle) => {
      const result = await translateArticleRealtime(
        article,
        userState.translationSettings
      );
      setTranslationCache((prev) => {
        const nextCache = { ...prev, [article.id]: result };
        saveTranslationCache(nextCache);
        return nextCache;
      });
      setCacheStats(getCacheStats());
    },
    [userState.translationSettings]
  );

  // Automatic real-time client fallback: if any article in the active snapshot
  // or a historical archive lacks a pre-translated Chinese title, translate it in real time.
  useEffect(() => {
    if (userState.translationSettings.mode === 'off') return;
    const pool = activeView === 'archives' ? loadedArchive?.articles || [] : resolved.articles;
    const missing = pool.filter((a) => !a.titleZh && !translationCache[a.id]).slice(0, 15);
    if (missing.length === 0) return;

    let cancelled = false;
    (async () => {
      for (const item of missing) {
        if (cancelled) break;
        try {
          const res = await translateArticleRealtime(item, userState.translationSettings);
          if (cancelled) break;
          setTranslationCache((prev) => {
            if (prev[item.id]) return prev;
            const next = { ...prev, [item.id]: res };
            saveTranslationCache(next);
            return next;
          });
        } catch {
          break; // Stop silently on transient offline/network error
        }
      }
    })();

    return () => {
      cancelled = true;
    };
  }, [activeView, loadedArchive, resolved.articles, translationCache, userState.translationSettings]);

  const handleInstallPwa = async () => {
    if (!installPrompt) return;
    await installPrompt.prompt();
    await installPrompt.userChoice;
    setInstallPrompt(null);
  };

  const handleClearCaches = () => {
    clearNewsCaches();
    setTranslationCache({});
    setCacheStats(getCacheStats());
  };

  const trackedClusterIds = useMemo(
    () =>
      new Set(
        userState.trackedEvents
          .map((t) => t.linkedClusterId)
          .filter((x): x is string => Boolean(x))
      ),
    [userState.trackedEvents]
  );

  return (
    <div className="min-h-screen flex flex-col">
      <Header
        activeView={activeView}
        onChangeView={setActiveView}
        dataMode={userState.dataMode}
        onChangeDataMode={handleChangeDataMode}
        generatedAt={snapshot?.generatedAt ?? null}
        isRefreshing={isRefreshing}
        onRefresh={() => fetchAllData(userState.dataMode, true)}
        fromOfflineCache={fromOfflineCache}
        warningMessage={warningMessage}
        demoNotice={snapshot?.demoNotice}
        theme={userState.theme}
        effectiveDark={effectiveDark}
        onToggleTheme={handleToggleTheme}
        translationMode={userState.translationSettings.mode}
        onCycleTranslationMode={handleCycleTranslationMode}
        onOpenSettings={() => {
          setCacheStats(getCacheStats());
          setSettingsOpen(true);
        }}
        canInstallPwa={Boolean(installPrompt)}
        onInstallPwa={handleInstallPwa}
        counts={{
          clusters: resolved.clusters.length,
          tracked: userState.trackedEvents.length,
          saved: Object.keys(userState.bookmarks).length,
          history: userState.history.length,
          activeOutlets: snapshot?.stats.activeOutlets ?? 21,
          totalOutlets: sources.length || snapshot?.stats.totalOutlets || 26,
        }}
      />

      {/* Mobile secondary shortcuts for Saved & History */}
      <div className="md:hidden px-3 pt-2.5 flex items-center justify-end gap-2 text-xs">
        <button
          type="button"
          onClick={() => setActiveView('saved')}
          className={`px-2.5 py-1 rounded-full border ${
            activeView === 'saved'
              ? 'border-[var(--accent-blue)] text-[var(--accent-blue)] font-semibold'
              : 'border-[var(--border-hairline)] text-[var(--text-secondary)]'
          }`}
        >
          收藏 ({Object.keys(userState.bookmarks).length})
        </button>
        <button
          type="button"
          onClick={() => setActiveView('history')}
          className={`px-2.5 py-1 rounded-full border ${
            activeView === 'history'
              ? 'border-[var(--accent-blue)] text-[var(--accent-blue)] font-semibold'
              : 'border-[var(--border-hairline)] text-[var(--text-secondary)]'
          }`}
        >
          阅读历史 ({userState.history.length})
        </button>
      </div>

      <main className="flex-1 max-w-7xl w-full mx-auto px-3 sm:px-6 py-4 sm:py-6 pb-24 md:pb-12">
        {isLoading ? (
          <div className="newsroom-surface border rounded-xl p-16 flex flex-col items-center justify-center gap-3 text-sm text-[var(--text-muted)]">
            <Loader2 className="w-7 h-7 animate-spin text-[var(--accent-blue)]" />
            <span>正在加载 Global News Hub 国际新闻编辑部数据…</span>
          </div>
        ) : loadError ? (
          <div className="newsroom-surface border border-red-200 dark:border-red-900 rounded-xl p-8 text-center space-y-3">
            <AlertCircle className="w-8 h-8 text-red-600 mx-auto" />
            <p className="font-editorial text-lg font-bold">{loadError}</p>
            <div className="flex items-center justify-center gap-3">
              <button
                type="button"
                onClick={() => fetchAllData(userState.dataMode, true)}
                className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-[var(--accent-blue)] text-white text-sm font-medium cursor-pointer"
              >
                <RefreshCw className="w-4 h-4" />
                <span>重试加载</span>
              </button>
              <button
                type="button"
                onClick={() => handleChangeDataMode('demo')}
                className="px-4 py-2 rounded-lg border border-[var(--border-hairline)] text-sm font-medium cursor-pointer"
              >
                切换至演示数据模式
              </button>
            </div>
          </div>
        ) : (
          <>
            {activeView === 'frontpage' && (
              <>
                <FilterBar
                  filters={filters}
                  onChange={setFilters}
                  sources={sources}
                  totalMatched={filteredArticles.length}
                  isFiltered={isFiltered}
                />
                <FrontPageView
                  articles={resolved.articles}
                  filteredArticles={filteredArticles}
                  clusters={resolved.clusters}
                  clusterById={resolved.clusterById}
                  isFiltered={isFiltered}
                  readIdSet={readIdSet}
                  bookmarks={userState.bookmarks}
                  translationMode={userState.translationSettings.mode}
                  translationCache={translationCache}
                  onSelectCategory={(cat) => {
                    setFilters((prev) => ({ ...prev, category: cat }));
                    window.scrollTo({ top: 0, behavior: 'smooth' });
                  }}
                  onToggleBookmark={handleToggleBookmark}
                  onToggleRead={handleToggleRead}
                  onOpenArticle={handleOpenArticle}
                  onOpenCluster={handleOpenCluster}
                  onAssignCluster={setAssignModalArticle}
                  onRequestTranslate={handleRequestTranslate}
                  onResetFilters={() => setFilters(INITIAL_FILTERS)}
                />
              </>
            )}

            {activeView === 'clusters' && (
              <ClusterCompareView
                clusters={resolved.clusters}
                articlesByClusterId={resolved.articlesByClusterId}
                selectedClusterId={selectedClusterId}
                onSelectCluster={setSelectedClusterId}
                onRenameCluster={handleRenameCluster}
                onDetachArticle={(articleId) => handleAssignArticleToCluster(articleId, null)}
                onCreateCustomCluster={(title, cat, kws) =>
                  handleCreateCustomCluster(title, cat, kws)
                }
                onTrackCluster={handleTrackCluster}
                trackedClusterIds={trackedClusterIds}
                translationMode={userState.translationSettings.mode}
                translationCache={translationCache}
                onOpenArticle={handleOpenArticle}
              />
            )}

            {activeView === 'tracker' && (
              <EventTrackerView
                trackedEvents={userState.trackedEvents}
                articles={resolved.articles}
                clusters={resolved.clusters}
                onAddTrackedEvent={handleAddTrackedEvent}
                onRemoveTrackedEvent={handleRemoveTrackedEvent}
                onTrackCluster={handleTrackCluster}
                translationMode={userState.translationSettings.mode}
                translationCache={translationCache}
                onOpenArticle={handleOpenArticle}
              />
            )}

            {activeView === 'archives' && (
              <ArchiveView
                archives={archives}
                selectedDate={selectedArchiveDate}
                loadedArchive={loadedArchive}
                isLoadingArchive={isLoadingArchive}
                onSelectArchive={handleSelectArchive}
                translationMode={userState.translationSettings.mode}
                translationCache={translationCache}
                onOpenArticle={handleOpenArticle}
              />
            )}

            {activeView === 'sources' && (
              <SourcesDirectoryView
                sources={sources}
                updatedAt={sourcesUpdatedAt}
                onFilterBySource={(sourceId) => {
                  setFilters({ ...INITIAL_FILTERS, sourceId });
                  setActiveView('frontpage');
                  window.scrollTo({ top: 0, behavior: 'smooth' });
                }}
              />
            )}

            {activeView === 'saved' && (
              <SavedView
                bookmarks={userState.bookmarks}
                readIdSet={readIdSet}
                clusterById={resolved.clusterById}
                translationMode={userState.translationSettings.mode}
                translationCache={translationCache}
                onToggleBookmark={handleToggleBookmark}
                onToggleRead={handleToggleRead}
                onOpenArticle={handleOpenArticle}
                onOpenCluster={handleOpenCluster}
                onAssignCluster={setAssignModalArticle}
                onRequestTranslate={handleRequestTranslate}
              />
            )}

            {activeView === 'history' && (
              <HistoryView
                history={userState.history}
                onClearHistory={() => setUserState((prev) => ({ ...prev, history: [] }))}
              />
            )}
          </>
        )}
      </main>

      <footer className="hidden md:block border-t border-[var(--border-hairline)] py-6 text-xs text-[var(--text-muted)]">
        <div className="max-w-7xl mx-auto px-6 flex flex-wrap items-center justify-between gap-2">
          <span>
            Global News Hub · 个人全球新闻阅读与媒体研究工作台 · 仅聚合各媒体官方公开 RSS 标题与摘要
          </span>
          <span>不绕过付费墙 · 不抓取全文 · 不收集个人数据</span>
        </div>
      </footer>

      <ClusterAssignModal
        article={assignModalArticle}
        clusters={resolved.clusters}
        onClose={() => setAssignModalArticle(null)}
        onAssignToCluster={handleAssignArticleToCluster}
        onCreateAndAssign={(article, title, cat, kws) =>
          handleCreateCustomCluster(title, cat, kws, article.id)
        }
      />

      <SettingsModal
        open={settingsOpen}
        onClose={() => setSettingsOpen(false)}
        settings={userState.translationSettings}
        onChangeSettings={(translationSettings) =>
          setUserState((prev) => ({ ...prev, translationSettings }))
        }
        cacheStats={cacheStats}
        onClearCaches={handleClearCaches}
        canInstallPwa={Boolean(installPrompt)}
        onInstallPwa={handleInstallPwa}
      />
    </div>
  );
}
export default App;
