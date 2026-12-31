import {
  Archive,
  Bookmark,
  Database,
  Download,
  GitCompare,
  Globe,
  History,
  Languages,
  Moon,
  Newspaper,
  Radar,
  RefreshCw,
  Settings,
  Sun,
  WifiOff,
} from 'lucide-react';
import type { AppView, DataMode, ThemeMode, TranslationMode } from '../types/news';
import { formatExactTimestamp } from '../lib/formatters';

interface HeaderProps {
  activeView: AppView;
  onChangeView: (view: AppView) => void;
  dataMode: DataMode;
  onChangeDataMode: (mode: DataMode) => void;
  generatedAt: string | null;
  isRefreshing: boolean;
  onRefresh: () => void;
  fromOfflineCache: boolean;
  warningMessage: string | null;
  demoNotice?: string;
  theme: ThemeMode;
  effectiveDark: boolean;
  onToggleTheme: () => void;
  translationMode: TranslationMode;
  onCycleTranslationMode: () => void;
  onOpenSettings: () => void;
  canInstallPwa: boolean;
  onInstallPwa: () => void;
  counts: {
    clusters: number;
    tracked: number;
    saved: number;
    history: number;
    activeOutlets: number;
    totalOutlets: number;
  };
}

const NAV_ITEMS: Array<{
  id: AppView;
  label: string;
  mobileLabel: string;
  icon: typeof Newspaper;
}> = [
  { id: 'frontpage', label: '头版编辑部', mobileLabel: '头版', icon: Newspaper },
  { id: 'clusters', label: '多源事件对比', mobileLabel: '对比', icon: GitCompare },
  { id: 'tracker', label: '重大事件追踪', mobileLabel: '追踪', icon: Radar },
  { id: 'archives', label: '每日归档', mobileLabel: '归档', icon: Archive },
  { id: 'sources', label: '媒体数据库', mobileLabel: '媒体', icon: Database },
  { id: 'saved', label: '收藏夹', mobileLabel: '收藏', icon: Bookmark },
  { id: 'history', label: '阅读历史', mobileLabel: '历史', icon: History },
];

export function Header({
  activeView,
  onChangeView,
  dataMode,
  onChangeDataMode,
  generatedAt,
  isRefreshing,
  onRefresh,
  fromOfflineCache,
  warningMessage,
  demoNotice,
  effectiveDark,
  onToggleTheme,
  translationMode,
  onCycleTranslationMode,
  onOpenSettings,
  canInstallPwa,
  onInstallPwa,
  counts,
}: HeaderProps) {
  const todayFormatted = new Intl.DateTimeFormat('zh-CN', {
    year: 'numeric',
    month: 'long',
    day: 'numeric',
    weekday: 'long',
  }).format(new Date());

  return (
    <>
      <header className="sticky top-0 z-40 shadow-sm">
        {/* Top Navy Editorial Bar */}
        <div
          className="safe-pt text-white"
          style={{ backgroundColor: 'var(--bg-masthead)' }}
        >
          <div className="max-w-7xl mx-auto px-3 sm:px-6">
            {/* Utility strip */}
            <div className="flex flex-wrap items-center justify-between gap-2 py-2 text-xs border-b border-white/15">
              <div className="flex items-center gap-3 min-w-0">
                <span className="hidden sm:inline text-slate-300">{todayFormatted}</span>
                <span className="inline-flex items-center gap-1.5 text-slate-200 font-tabular">
                  <span
                    className={`w-2 h-2 rounded-full ${
                      dataMode === 'demo'
                        ? 'bg-amber-400'
                        : fromOfflineCache
                        ? 'bg-orange-400'
                        : 'bg-emerald-400'
                    }`}
                  />
                  {dataMode === 'demo'
                    ? '演示快照模式'
                    : fromOfflineCache
                    ? '离线缓存模式'
                    : `活跃源 ${counts.activeOutlets}/${counts.totalOutlets}`}
                </span>
                {generatedAt && (
                  <span className="hidden md:inline text-slate-400 font-tabular">
                    数据更新：{formatExactTimestamp(generatedAt)}
                  </span>
                )}
              </div>

              <div className="flex items-center gap-1.5 sm:gap-2">
                {/* Live vs Demo Switcher */}
                <div
                  className="inline-flex rounded-md bg-white/10 p-0.5 border border-white/15"
                  role="group"
                  aria-label="数据模式切换"
                >
                  <button
                    type="button"
                    onClick={() => onChangeDataMode('live')}
                    className={`px-2 py-0.5 rounded text-[11px] font-medium transition cursor-pointer ${
                      dataMode === 'live'
                        ? 'bg-white text-slate-900 shadow-xs'
                        : 'text-slate-200 hover:text-white'
                    }`}
                  >
                    实时 RSS
                  </button>
                  <button
                    type="button"
                    onClick={() => onChangeDataMode('demo')}
                    className={`px-2 py-0.5 rounded text-[11px] font-medium transition cursor-pointer ${
                      dataMode === 'demo'
                        ? 'bg-amber-400 text-slate-950 font-semibold shadow-xs'
                        : 'text-slate-200 hover:text-white'
                    }`}
                  >
                    演示数据
                  </button>
                </div>

                <button
                  type="button"
                  onClick={onRefresh}
                  disabled={isRefreshing}
                  title="手动刷新数据"
                  className="inline-flex items-center gap-1 px-2 py-1 rounded bg-white/10 hover:bg-white/20 text-white transition cursor-pointer disabled:opacity-50"
                >
                  <RefreshCw className={`w-3.5 h-3.5 ${isRefreshing ? 'animate-spin' : ''}`} />
                  <span className="hidden sm:inline">刷新</span>
                </button>

                <button
                  type="button"
                  onClick={onCycleTranslationMode}
                  title="切换中英双语显示顺序（点击循环：中文优先 / 原文优先 / 仅原文）"
                  className="inline-flex items-center gap-1 px-2 py-1 rounded bg-blue-500/25 hover:bg-blue-500/40 border border-blue-300/30 text-white transition cursor-pointer"
                >
                  <Languages className="w-3.5 h-3.5" />
                  <span className="text-[11px] font-medium">
                    {translationMode === 'off'
                      ? '仅原文'
                      : translationMode === 'bilingual-en-first'
                      ? '原文优先'
                      : translationMode === 'custom-api'
                      ? '自定义译文'
                      : '中文实时'}
                  </span>
                </button>

                {canInstallPwa && (
                  <button
                    type="button"
                    onClick={onInstallPwa}
                    className="inline-flex items-center gap-1 px-2 py-1 rounded bg-blue-500 hover:bg-blue-400 text-white font-medium transition cursor-pointer"
                  >
                    <Download className="w-3.5 h-3.5" />
                    <span className="hidden sm:inline">安装 PWA</span>
                  </button>
                )}

                <button
                  type="button"
                  onClick={onToggleTheme}
                  title={effectiveDark ? '切换浅色模式' : '切换深色模式'}
                  aria-label="切换深浅色模式"
                  className="p-1.5 rounded bg-white/10 hover:bg-white/20 text-white transition cursor-pointer"
                >
                  {effectiveDark ? <Sun className="w-3.5 h-3.5" /> : <Moon className="w-3.5 h-3.5" />}
                </button>

                <button
                  type="button"
                  onClick={onOpenSettings}
                  title="设置与离线状态"
                  aria-label="打开设置"
                  className="p-1.5 rounded bg-white/10 hover:bg-white/20 text-white transition cursor-pointer"
                >
                  <Settings className="w-3.5 h-3.5" />
                </button>
              </div>
            </div>

            {/* Masthead Title */}
            <div className="py-3 sm:py-4 flex items-center justify-between gap-4">
              <button
                type="button"
                onClick={() => onChangeView('frontpage')}
                className="flex items-center gap-2.5 text-left group cursor-pointer"
              >
                <div className="w-9 h-9 rounded-lg bg-white/10 border border-white/20 flex items-center justify-center relative shrink-0">
                  <Globe className="w-5 h-5 text-blue-200" />
                  <span className="w-2 h-2 rounded-full bg-red-500 absolute top-1.5 right-1.5" />
                </div>
                <div>
                  <h1 className="font-editorial text-xl sm:text-2xl font-bold tracking-wider leading-tight text-white">
                    GLOBAL NEWS HUB
                  </h1>
                  <p className="text-[11px] sm:text-xs text-blue-200/90 tracking-wide">
                    全球顶级媒体新闻聚合与跨源研究工作台
                  </p>
                </div>
              </button>

              {generatedAt && (
                <div className="text-right text-[11px] text-slate-300 sm:hidden font-tabular">
                  <div>更新时间</div>
                  <div>{formatExactTimestamp(generatedAt).slice(5)}</div>
                </div>
              )}
            </div>
          </div>
        </div>

        {/* Desktop Editorial Section Navigation */}
        <nav
          aria-label="主导航"
          className="hidden md:block border-b newsroom-surface"
        >
          <div className="max-w-7xl mx-auto px-6 flex items-center gap-1 overflow-x-auto no-scrollbar">
            {NAV_ITEMS.map((item) => {
              const Icon = item.icon;
              const isActive = activeView === item.id;
              let badge: number | null = null;
              if (item.id === 'clusters' && counts.clusters > 0) badge = counts.clusters;
              if (item.id === 'tracker' && counts.tracked > 0) badge = counts.tracked;
              if (item.id === 'saved' && counts.saved > 0) badge = counts.saved;
              if (item.id === 'sources') badge = counts.totalOutlets;

              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => onChangeView(item.id)}
                  className={`flex items-center gap-1.5 px-3.5 py-2.5 text-sm font-medium border-b-2 transition whitespace-nowrap cursor-pointer ${
                    isActive
                      ? 'border-[var(--accent-blue)] text-[var(--accent-blue)]'
                      : 'border-transparent text-[var(--text-secondary)] hover:text-[var(--text-primary)]'
                  }`}
                >
                  <Icon className="w-4 h-4" />
                  <span>{item.label}</span>
                  {badge !== null && (
                    <span
                      className={`ml-0.5 px-1.5 py-0.2 rounded-full text-[11px] font-tabular ${
                        isActive
                          ? 'bg-blue-100 text-blue-800 dark:bg-blue-950 dark:text-blue-200'
                          : 'bg-slate-100 text-slate-600 dark:bg-slate-800 dark:text-slate-300'
                      }`}
                    >
                      {badge}
                    </span>
                  )}
                </button>
              );
            })}
          </div>
        </nav>

        {/* Demo Mode Unmistakable Banner */}
        {dataMode === 'demo' && (
          <div
            role="status"
            className="bg-amber-50 dark:bg-amber-950/90 border-b border-amber-300 dark:border-amber-800 text-amber-950 dark:text-amber-100"
          >
            <div className="max-w-7xl mx-auto px-3 sm:px-6 py-2 flex flex-wrap items-center justify-between gap-2 text-xs">
              <div className="flex items-center gap-2">
                <span className="px-1.5 py-0.5 rounded bg-amber-500 text-slate-950 font-bold uppercase tracking-wider text-[10px]">
                  DEMO MODE
                </span>
                <span>
                  {demoNotice ||
                    '当前为演示数据模式（非实时新闻），仅供离线体验功能与排版。'}
                </span>
              </div>
              <button
                type="button"
                onClick={() => onChangeDataMode('live')}
                className="px-2.5 py-1 rounded bg-amber-900 text-white dark:bg-amber-400 dark:text-slate-950 font-medium hover:opacity-90 cursor-pointer shrink-0"
              >
                切回实时 RSS 模式
              </button>
            </div>
          </div>
        )}

        {/* Offline / Warning Banner */}
        {warningMessage && (
          <div
            role="alert"
            className="bg-sky-50 dark:bg-sky-950/90 border-b border-sky-200 dark:border-sky-800 text-sky-900 dark:text-sky-100"
          >
            <div className="max-w-7xl mx-auto px-3 sm:px-6 py-1.5 flex items-center gap-2 text-xs">
              <WifiOff className="w-3.5 h-3.5 shrink-0" />
              <span>{warningMessage}</span>
            </div>
          </div>
        )}
      </header>

      {/* Mobile Bottom Navigation Bar (iPhone safe area aware) */}
      <nav
        aria-label="移动端导航"
        className="md:hidden fixed bottom-0 inset-x-0 z-40 border-t newsroom-surface safe-pb shadow-[0_-2px_10px_rgba(0,0,0,0.06)]"
      >
        <div className="grid grid-cols-5 px-1 pt-1 pb-1">
          {NAV_ITEMS.slice(0, 5).map((item) => {
            const Icon = item.icon;
            const isActive = activeView === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => onChangeView(item.id)}
                className={`flex flex-col items-center justify-center py-1 rounded-md text-[10px] gap-0.5 cursor-pointer ${
                  isActive
                    ? 'text-[var(--accent-blue)] font-semibold'
                    : 'text-[var(--text-muted)]'
                }`}
              >
                <Icon className="w-4 h-4" />
                <span>{item.mobileLabel}</span>
              </button>
            );
          })}
        </div>
      </nav>
    </>
  );
}
