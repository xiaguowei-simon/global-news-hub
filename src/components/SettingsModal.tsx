import { HardDrive, Languages, ShieldCheck, Smartphone, Trash2, X } from 'lucide-react';
import type { TranslationMode, TranslationSettings } from '../types/news';
import { formatExactTimestamp } from '../lib/formatters';

interface SettingsModalProps {
  open: boolean;
  onClose: () => void;
  settings: TranslationSettings;
  onChangeSettings: (next: TranslationSettings) => void;
  cacheStats: {
    liveCachedAt: string | null;
    localArchiveDates: string[];
    translationCount: number;
    approxKB: number;
  };
  onClearCaches: () => void;
  canInstallPwa: boolean;
  onInstallPwa: () => void;
}

export function SettingsModal({
  open,
  onClose,
  settings,
  onChangeSettings,
  cacheStats,
  onClearCaches,
  canInstallPwa,
  onInstallPwa,
}: SettingsModalProps) {
  if (!open) return null;

  const setMode = (mode: TranslationMode) =>
    onChangeSettings({ ...settings, mode });

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="settings-modal-title"
      className="fixed inset-0 z-50 bg-slate-950/60 backdrop-blur-xs flex items-center justify-center p-4"
    >
      <div className="newsroom-surface border rounded-2xl max-w-xl w-full max-h-[88vh] overflow-y-auto p-5 sm:p-6 shadow-xl space-y-5">
        <div className="flex items-center justify-between pb-3 border-b border-[var(--border-hairline)]">
          <h2 id="settings-modal-title" className="font-editorial text-xl font-bold">
            工作台设置 · 中文阅读辅助与离线缓存
          </h2>
          <button
            type="button"
            onClick={onClose}
            aria-label="关闭设置"
            className="p-1.5 rounded hover:bg-[var(--bg-subtle)] cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Chinese Reading Assistance */}
        <section className="space-y-3">
          <div className="flex items-center gap-2 text-sm font-bold">
            <Languages className="w-4 h-4 text-[var(--accent-blue)]" />
            <h3>全量新闻中文实时翻译设置</h3>
          </div>
          <p className="text-xs text-[var(--text-secondary)] leading-relaxed">
            每 2 小时同步官方 RSS 时已自动按原语种（英/法/德/西）将 100% 标题、摘要与多源事件实时译为中文，始终保留外文原标题对照；若浏览旧归档缺失译文，浏览器亦会自动触发实时翻译并本地缓存。
          </p>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 text-xs">
            {(
              [
                ['bilingual-zh-first', '中文优先双语（推荐）', '中文主标题与摘要置顶，下方保留英文/欧洲原文对照'],
                ['bilingual-en-first', '原文优先双语', '外文原标题置顶，下方紧跟实时中文译文与摘要'],
                ['off', '仅显示原文', '隐藏中文译文，还原纯粹原版国际报刊排版'],
                ['custom-api', '自定义翻译接口', '可选配置个人 LibreTranslate 或 OpenAI 兼容 API'],
              ] as Array<[TranslationMode, string, string]>
            ).map(([m, label, desc]) => (
              <button
                key={m}
                type="button"
                onClick={() => setMode(m)}
                className={`p-3 rounded-xl border text-left transition cursor-pointer ${
                  settings.mode === m
                    ? 'border-[var(--accent-blue)] bg-blue-50/70 dark:bg-blue-950/50'
                    : 'border-[var(--border-hairline)] hover:border-[var(--border-strong)]'
                }`}
              >
                <div className="font-bold text-[var(--text-primary)]">{label}</div>
                <div className="text-[11px] text-[var(--text-muted)] mt-1">{desc}</div>
              </button>
            ))}
          </div>

          {settings.mode === 'custom-api' && (
            <div className="p-3.5 rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-page)] space-y-2.5 text-xs">
              <div className="flex items-center gap-2">
                <label className="font-semibold">接口类型：</label>
                <select
                  value={settings.providerType}
                  onChange={(e) =>
                    onChangeSettings({
                      ...settings,
                      providerType: e.target.value as TranslationSettings['providerType'],
                    })
                  }
                  className="px-2 py-1 rounded border border-[var(--border-hairline)] bg-[var(--bg-surface)]"
                >
                  <option value="libretranslate">LibreTranslate（开源自建/免费兼容）</option>
                  <option value="openai-compatible">OpenAI 兼容 Chat Completions 接口</option>
                </select>
              </div>
              <div>
                <label className="block font-semibold mb-1">接口 URL</label>
                <input
                  type="url"
                  value={settings.endpointUrl}
                  onChange={(e) =>
                    onChangeSettings({ ...settings, endpointUrl: e.target.value })
                  }
                  placeholder={
                    settings.providerType === 'libretranslate'
                      ? 'https://your-libretranslate-host/translate'
                      : 'https://api.openai.com/v1/chat/completions'
                  }
                  className="w-full px-3 py-1.5 rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-surface)]"
                />
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                <div>
                  <label className="block font-semibold mb-1">API Key（可选，仅存本地浏览器）</label>
                  <input
                    type="password"
                    value={settings.apiKey}
                    onChange={(e) =>
                      onChangeSettings({ ...settings, apiKey: e.target.value })
                    }
                    placeholder="不会上传到任何第三方后端"
                    className="w-full px-3 py-1.5 rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-surface)]"
                  />
                </div>
                {settings.providerType === 'openai-compatible' && (
                  <div>
                    <label className="block font-semibold mb-1">模型名称</label>
                    <input
                      type="text"
                      value={settings.model}
                      onChange={(e) =>
                        onChangeSettings({ ...settings, model: e.target.value })
                      }
                      placeholder="gpt-4o-mini"
                      className="w-full px-3 py-1.5 rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-surface)]"
                    />
                  </div>
                )}
              </div>
            </div>
          )}
        </section>

        {/* Local Cache & Offline */}
        <section className="pt-4 border-t border-[var(--border-hairline)] space-y-3">
          <div className="flex items-center gap-2 text-sm font-bold">
            <HardDrive className="w-4 h-4 text-[var(--accent-blue)]" />
            <h3>本地缓存与离线阅读状态</h3>
          </div>
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 text-xs">
            <div className="p-2.5 rounded-lg bg-[var(--bg-page)] border border-[var(--border-hairline)]">
              <div className="text-[var(--text-muted)]">本地占用</div>
              <div className="font-tabular font-bold text-sm mt-0.5">{cacheStats.approxKB} KB</div>
            </div>
            <div className="p-2.5 rounded-lg bg-[var(--bg-page)] border border-[var(--border-hairline)]">
              <div className="text-[var(--text-muted)]">本地归档天数</div>
              <div className="font-tabular font-bold text-sm mt-0.5">
                {cacheStats.localArchiveDates.length} 天
              </div>
            </div>
            <div className="p-2.5 rounded-lg bg-[var(--bg-page)] border border-[var(--border-hairline)]">
              <div className="text-[var(--text-muted)]">译文缓存</div>
              <div className="font-tabular font-bold text-sm mt-0.5">
                {cacheStats.translationCount} 条
              </div>
            </div>
            <div className="p-2.5 rounded-lg bg-[var(--bg-page)] border border-[var(--border-hairline)]">
              <div className="text-[var(--text-muted)]">最近缓存</div>
              <div className="font-tabular font-bold text-[11px] mt-1 truncate">
                {cacheStats.liveCachedAt ? formatExactTimestamp(cacheStats.liveCachedAt).slice(5) : '无'}
              </div>
            </div>
          </div>
          <button
            type="button"
            onClick={onClearCaches}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-red-200 dark:border-red-900 text-red-700 dark:text-red-300 text-xs font-medium hover:bg-red-50 dark:hover:bg-red-950/40 cursor-pointer"
          >
            <Trash2 className="w-3.5 h-3.5" />
            <span>清空新闻数据缓存（保留收藏与阅读历史）</span>
          </button>
        </section>

        {/* PWA & Privacy */}
        <section className="pt-4 border-t border-[var(--border-hairline)] space-y-2.5 text-xs text-[var(--text-secondary)]">
          <div className="flex items-center gap-2 text-sm font-bold text-[var(--text-primary)]">
            <Smartphone className="w-4 h-4 text-[var(--accent-blue)]" />
            <h3>PWA 安装与 iPhone 主屏幕适配</h3>
          </div>
          <p>
            支持离线应用壳缓存与 iPhone 安全区域适配。iOS Safari 请点击底部分享图标 →
            <strong>「添加到主屏幕」</strong>即可获得全屏原生新闻阅读体验。
          </p>
          {canInstallPwa && (
            <button
              type="button"
              onClick={onInstallPwa}
              className="px-3.5 py-2 rounded-lg bg-[var(--accent-blue)] text-white font-semibold cursor-pointer"
            >
              立即安装 Global News Hub 到桌面
            </button>
          )}
          <div className="flex items-center gap-1.5 pt-2 text-[11px] text-emerald-700 dark:text-emerald-400">
            <ShieldCheck className="w-4 h-4 shrink-0" />
            <span>零登录 · 零个人数据收集 · 纯静态 GitHub Pages + GitHub Actions 公开 RSS 架构</span>
          </div>
        </section>
      </div>
    </div>
  );
}
