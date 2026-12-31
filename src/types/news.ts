export type CategoryId =
  | 'top-stories'
  | 'world'
  | 'business'
  | 'tech'
  | 'china'
  | 'europe'
  | 'us'
  | 'culture'
  | 'deep-dive';

export type RegionId = 'all' | 'china' | 'us' | 'uk' | 'europe';
export type ContentType = 'news' | 'analysis' | 'opinion';
export type DataMode = 'live' | 'demo';
export type ThemeMode = 'light' | 'dark' | 'system';

export type AppView =
  | 'frontpage'
  | 'clusters'
  | 'tracker'
  | 'archives'
  | 'sources'
  | 'saved'
  | 'history';

export interface CategoryMeta {
  id: CategoryId;
  labelZh: string;
  labelEn: string;
  description: string;
}

export const CATEGORIES: CategoryMeta[] = [
  { id: 'top-stories', labelZh: '今日全球头条', labelEn: 'Top Global', description: '全球最具影响力的当日头条' },
  { id: 'world', labelZh: '国际重大事件', labelEn: 'World', description: '国际政治、外交与地缘动态' },
  { id: 'business', labelZh: '全球商业财经', labelEn: 'Business & Finance', description: '宏观经济、金融市场与企业动态' },
  { id: 'tech', labelZh: '科技与人工智能', labelEn: 'Tech & AI', description: '人工智能、半导体与数字监管' },
  { id: 'china', labelZh: '中国新闻', labelEn: 'China', description: '中国政经、科技产业、大中华区与涉华深度报道' },
  { id: 'europe', labelZh: '欧洲新闻', labelEn: 'Europe', description: '欧盟政策、英法德西与欧洲议题' },
  { id: 'us', labelZh: '美国新闻', labelEn: 'United States', description: '美国政治、经济与社会报道' },
  { id: 'culture', labelZh: '文化艺术', labelEn: 'Culture & Arts', description: '文化批评、电影、文学与设计' },
  { id: 'deep-dive', labelZh: '深度报道', labelEn: 'In-Depth', description: '调查报道、长篇特稿与专题分析' },
];

export const CATEGORY_MAP: Record<CategoryId, CategoryMeta> = Object.fromEntries(
  CATEGORIES.map((c) => [c.id, c])
) as Record<CategoryId, CategoryMeta>;

export interface FeedDefinition {
  url: string;
  category: CategoryId;
  label: string;
}

export interface FeedHealthCheck {
  label: string;
  url: string;
  ok: boolean;
  itemCount: number;
  latencyMs: number;
  error: string | null;
}

export interface MediaSource {
  id: string;
  name: string;
  zhName: string;
  shortName: string;
  country: string;
  countryZh: string;
  region: 'china' | 'us' | 'uk' | 'europe';
  language: string;
  website: string;
  paywallType: 'free' | 'metered' | 'paywall';
  categories: CategoryId[];
  status: 'active' | 'partial' | 'unavailable';
  runtimeStatus?: 'active' | 'partial' | 'degraded' | 'unavailable';
  statusReason: string;
  alternativeNote: string;
  feeds: FeedDefinition[];
  lastVerifiedAt?: string;
  activeFeedCount?: number;
  totalFeedCount?: number;
  articleCount?: number;
  feedHealth?: FeedHealthCheck[];
}

export interface TranslationMeta {
  provider: string;
  translatedAt: string;
  isDemoSample?: boolean;
}

export interface NewsArticle {
  id: string;
  sourceId: string;
  sourceName: string;
  sourceShortName: string;
  sourceZhName: string;
  country: string;
  countryZh: string;
  region: 'china' | 'us' | 'uk' | 'europe';
  language: string;
  paywallType: 'free' | 'metered' | 'paywall';
  title: string;
  titleZh: string | null;
  summaryZh?: string | null;
  translationMeta: TranslationMeta | null;
  summary: string;
  url: string;
  imageUrl: string | null;
  author: string | null;
  publishedAt: string;
  category: CategoryId;
  feedLabel: string;
  tags: string[];
  contentType: ContentType;
  angleLabel: string;
  isBreaking: boolean;
  clusterId: string | null;
}

export interface EventCluster {
  id: string;
  title: string;
  titleZh: string | null;
  keywords: string[];
  category: CategoryId;
  articleIds: string[];
  sourceIds: string[];
  sourceCount: number;
  updatedAt: string;
  isMajor: boolean;
  isUserCustomized?: boolean;
}

export interface SnapshotStats {
  totalOutlets: number;
  activeOutlets: number;
  unavailableOutlets: number;
  feedsSucceeded: number;
  feedsAttempted: number;
  articleCount: number;
  clusterCount: number;
  translatedCount?: number;
}

export interface NewsSnapshot {
  schemaVersion: number;
  mode: DataMode;
  isDemo: boolean;
  demoNotice?: string;
  generatedAt: string;
  date: string;
  stats: SnapshotStats;
  articles: NewsArticle[];
  clusters: EventCluster[];
}

export interface SourcesPayload {
  schemaVersion: number;
  updatedAt: string;
  sources: MediaSource[];
}

export interface ArchiveIndexEntry {
  date: string;
  generatedAt: string;
  articleCount: number;
  clusterCount: number;
  topHeadline: string;
  topHeadlineZh?: string | null;
  file: string;
  isLocalOnly?: boolean;
}

export interface ArchiveIndexPayload {
  schemaVersion: number;
  updatedAt: string;
  archives: ArchiveIndexEntry[];
}

export interface ReadingHistoryEntry {
  articleId: string;
  title: string;
  titleZh?: string | null;
  sourceName: string;
  sourceShortName: string;
  category: CategoryId;
  url: string;
  readAt: string;
}

export interface TrackedEvent {
  id: string;
  title: string;
  keywords: string[];
  linkedClusterId: string | null;
  notes: string;
  createdAt: string;
}

export interface CustomClusterDef {
  id: string;
  title: string;
  category: CategoryId;
  keywords: string[];
  createdAt: string;
}

export interface ClusterOverrideState {
  /** articleId -> target clusterId, or null to explicitly detach from any automatic cluster */
  articleAssignments: Record<string, string | null>;
  /** clusterId -> custom title */
  renamedClusters: Record<string, string>;
  /** User-created manual event groups */
  customClusters: CustomClusterDef[];
}

export type TranslationMode = 'bilingual-zh-first' | 'bilingual-en-first' | 'off' | 'custom-api';

export interface TranslationSettings {
  mode: TranslationMode;
  providerType: 'libretranslate' | 'openai-compatible';
  endpointUrl: string;
  apiKey: string;
  model: string;
}
