# Global News Hub — 全球顶级媒体新闻聚合工作台

个人使用的国际新闻阅读与媒体研究 PWA（Progressive Web App），以专业国际新闻编辑部风格聚合美国、英国及欧洲 **26 家主流媒体**的官方公开 RSS，支持跨媒体同一事件对比、重大事件追踪、每日新闻归档、离线阅读缓存与诚实的中文阅读辅助。

- **零付费服务器 · 零登录 · 零个人数据收集**
- **合规数据源**：仅抓取已实测可用的媒体官方公开 RSS 标题、公开摘要与原文链接；绝不绕过付费墙、绝不抓取受限全文、绝不编造 RSS 地址
- **诚实边界**：实时数据模式与演示数据模式严格分离并醒目标注；未配置翻译接口时绝不伪造 AI 翻译

---

## 一、核心功能一览

1. **多媒体新闻聚合**：覆盖中国、美国、英国及欧洲 36 家主流媒体可扩展数据库（`scripts/media-catalog.json`）
2. **9 大编辑部头版板块**：今日全球头条、国际重大事件、全球商业财经、科技与人工智能、中国新闻、欧洲新闻、美国新闻、文化艺术、深度报道
3. **多维度筛选与搜索**：按新闻分类、媒体来源、国家/地区（中/美/英/法/德/西/泛欧）、报道类型（事实报道/深度分析/评论专栏）、未读状态与中英文关键词实时检索
4. **同一事件多媒体对比**：基于标题实体关键词权重与 48 小时时间窗口自动聚类；按 RSS 栏目严格区分「事实报道」「深度分析」「评论专栏」，不凭空推断媒体政治立场；支持用户**手动重命名、移出误归类报道、重新归组与新建自定义事件组**
5. **重大事件追踪**：可一键追踪多源热点或自定义关键词监控，自动按时间线聚合相关跨媒体报道
6. **每日新闻归档**：GitHub Actions 自动留存近 30 天每日静态归档 JSON，并与浏览器本地归档缓存无缝融合
7. **个人阅读工具**：本地收藏夹（支持 JSON 导出）、已读/未读状态同步、阅读历史记录
8. **全量新闻中文实时翻译**：每 2 小时同步官方 RSS 时自动按原语种（英/法/德/西）将 100% 标题、摘要与多源事件实时译为中文（增量复用缓存），默认「中文优先双语对照」并始终保留外文原标题，支持顶栏一键切换「中文实时 / 原文优先 / 仅原文」，且浏览器内置实时兜底翻译与可选自定义翻译接口
9. **PWA 与移动端体验**：蓝白编辑部视觉 + 红色突发强调、深色模式、iPhone 安全区域（`viewport-fit=cover` + `env(safe-area-inset-*)`）、Service Worker 应用壳与离线缓存

---

## 二、26 家媒体数据源实测核验状态

以下状态均由真实 HTTP 请求对各媒体官方域名逐一验证（核验日期：2026-12-28）：

| 地区 | 媒体名称 | 官方 RSS 状态 | 实测说明与合规入口 |
| :--- | :--- | :--- | :--- |
| 美国 | The New York Times (NYT) | **可用** (6 源) | 官方 `rss.nytimes.com` 实时更新 |
| 美国 | The Washington Post | **可用** (3 源) | 官方 World / National / Business RSS 可用（超时的 Politics 源已剔除） |
| 美国 | The Wall Street Journal (WSJ) | **可用** (4 源) | 道琼斯官方 `feeds.content.dowjones.io` 实时更新（仅展示标题摘要，不绕过付费墙） |
| 美国 | Associated Press (AP) | **暂不可用** | 官方 RSS 路径返回 HTTP 403，已停供免费公开 RSS；提供 `apnews.com` 官网免费阅读入口 |
| 美国 | CNN | **暂不可用** | 实测官方 `rss.cnn.com` 最新条目停更于 2023-04，为防陈旧内容冒充实时新闻已主动禁用；提供 `edition.cnn.com` 官网入口 |
| 美国 | Bloomberg | **可用** (4 源) | 官方 `feeds.bloomberg.com` 实时更新 |
| 美国 | NPR | **可用** (5 源) | 官方 `feeds.npr.org` 实时更新，全文免费开放 |
| 美国 | TIME | **可用** (3 源) | 官方 `time.com` RSS 实时更新 |
| 美国 | CNBC | **可用** (4 源) | 官方 CNBC RSS 实时更新 |
| 美国 | The New Yorker | **可用** (2 源) | 官方 News / Culture RSS 实时更新 |
| 英国 | Reuters | **暂不可用** | 官方 RSS 返回 HTTP 401/404（已于 2020 年停止公开免费 RSS）；提供 `reuters.com` 官网入口 |
| 英国 | BBC News | **可用** (7 源) | 官方 `feeds.bbci.co.uk` 全频道实时更新 |
| 英国 | The Guardian | **可用** (6 源) | 官方全站 RSS 实时更新，全文免费开放 |
| 英国 | Financial Times (FT) | **可用** (4 源) | 官方 `ft.com` RSS 实时更新（仅展示官方摘要，不绕过付费墙） |
| 英国 | The Economist | **可用** (6 源) | 官方分板块 RSS 实时更新 |
| 英国 | The Times | **暂不可用** | 官方 `/rss` 返回 HTML 订阅页，无开放 RSS；提供 `thetimes.com` 官网入口 |
| 英国 | Sky News | **可用** (5 源) | 官方 `feeds.skynews.com` 实时更新 |
| 英国 | The Independent | **可用** (4 源) | 官方 `independent.co.uk` RSS 实时更新 |
| 欧洲 | Le Monde (法) | **可用** (3 源) | 官方英文版及法文国际/财经 RSS 实时更新 |
| 欧洲 | AFP (法) | **暂不可用** | 官方 RSS 返回 HTTP 403，通讯社内容为机构商业授权；提供 `afp.com/en` 官网入口 |
| 欧洲 | France 24 (法) | **可用** (4 源) | 官方英文版 RSS 实时更新 |
| 欧洲 | Deutsche Welle (德) | **可用** (5 源) | 官方 RDF 1.0/RSS 英文频道实时更新 |
| 欧洲 | Die Zeit (德) | **可用** (4 源) | 官方 `newsfeed.zeit.de` 4 频道可用（404 的 Kultur 源已剔除） |
| 欧洲 | Der Spiegel (德) | **可用** (3 源) | 官方英文国际版及德文实时 RSS 可用 |
| 欧洲 | El País (西) | **可用** (2 源) | 官方英文版及西语国际 MRSS 可用 |
| 欧洲 | Euronews (泛欧) | **可用** (4 源) | 官方英文多频道 RSS 实时更新 |
| 中国 | South China Morning Post (南华早报) | **可用** (5 源) | 官方 China / Top / Business / Tech / World RSS 实时更新并自动译为中文 |
| 中国 | 中国新闻网 (中新网) | **可用** (1 源) | 官方即时新闻 RSS 实时更新（中文原版免费） |
| 中国 | CGTN | **可用** (4 源) | 官方 China / Business / Tech / World RSS 实时更新并自动译为中文 |
| 中国 | Sixth Tone (第六声) | **可用** (1 源) | 澎湃旗下英文中国深度特稿 RSS 实时更新并自动译为中文 |
| 中国 | FT 中文网 (FTChinese) | **可用** (1 源) | 官方每日精选 RSS 实时更新 |
| 中国 | 虎嗅 (Huxiu) | **可用** (1 源) | 官方商业与科技深度 RSS 实时更新 |
| 中国 | IT 之家 (ITHome) | **可用** (1 源) | 官方中国科技快讯 RSS 实时更新 |
| 中国 | 财新 (Caixin) | **暂不可用** | 官方 RSS 返回 HTTP 403/404；提供 `caixin.com` 官网订阅入口 |
| 中国 | 新华网 (Xinhua) | **暂不可用** | 旧版官方 RSS 停更于 2017–2018 年，已禁用以防陈旧内容；提供 `news.cn` 官网入口 |
| 中国 | 澎湃新闻 (The Paper) | **暂不可用** | 中文站无公开 XML RSS；提供 `thepaper.cn` 官网入口及旗下 Sixth Tone 源 |

**汇总**：实测 **28 家媒体（102 个官方 RSS/RDF 频道）正常可用**，**8 家暂不可用**（均诚实标注并提供官网直达入口）。

---

## 三、技术架构与 CORS 跨域方案

浏览器直接请求各大媒体 RSS XML 会遭遇 **CORS 跨域拦截**，而免费的公共 CORS 代理（如 `allorigins`、`rss2json`）普遍存在限流、宕机与隐私风险。本项目采用零服务器成本的静态化架构：

```text
21 家媒体官方 RSS (88 频道)
        │  (GitHub Actions 每 2 小时礼貌抓取，带重试与 14 天新鲜度过滤)
        ▼
scripts/fetch-feeds.mjs (XML/Atom/RDF 解析 + 去重 + 事实/评论标记 + 多源事件聚类)
        │
        ├──► public/data/latest.json          (实时静态快照)
        ├──► public/data/sources.json         (26 家媒体健康度与核验元数据)
        └──► public/data/archives/YYYY-MM-DD.json + index.json (近 30 天每日归档)
        │
        ▼
GitHub Pages (静态 CDN) ◄──► React + TypeScript + Tailwind PWA (Service Worker 离线缓存)
```

- **GitHub Actions 免费额度评估**：单次 RSS 同步约耗时 30–50 秒，每 2 小时执行 1 次（每天 12 次），月累计约 **300 分钟**，远低于 GitHub 公共仓库无限免费额度及私有仓库每月 2,000 分钟免费额度。
- **礼貌抓取控制**：单源并发上限 6，明确声明 `User-Agent`，仅获取 RSS XML（绝不爬取文章正文 HTML），支持失败指数退避重试。

---

## 四、本地开发与测试

```bash
# 1. 安装依赖
npm install

# 2. 手动运行官方 RSS 同步脚本（如需走本地代理可设置 NODE_USE_ENV_PROXY=1）
npm run feeds:sync

# 3. 启动本地开发服务器
npm run dev

# 4. 一键运行完整质检（TypeScript 类型检查 + Vitest 单元测试 + 子路径生产构建 + JSON 校验 + 验收测试）
bash scripts/check.sh
```

详细 GitHub Pages 部署步骤（面向 `xiaguowei-simon` 账号）与维护说明请参阅 [docs/DEPLOYMENT.md](./docs/DEPLOYMENT.md)。
