# Global News Hub — 部署与运维说明（GitHub Pages + GitHub Actions）

本项目专为零服务器成本设计，默认部署至 GitHub 账号 **`xiaguowei-simon`** 下的 GitHub Pages：
`https://xiaguowei-simon.github.io/global-news-hub/`

---

## 一、部署前核对

1. 确认本地 `gh auth status` 当前登录账号为 `xiaguowei-simon`（严禁推送至其他旧账号）。
2. 确保本地质检全部通过：
   ```bash
   bash scripts/check.sh
   ```

---

## 二、首次创建仓库并部署步骤

1. 在 `xiaguowei-simon` 账号下新建仓库 `global-news-hub`（公开仓库享有无限 GitHub Actions 免费分钟数与免费 GitHub Pages）。
2. 推送主分支代码：
   ```bash
   git init
   git branch -M main
   git add .
   git commit -m "feat: initial Global News Hub PWA with verified 26-outlet RSS pipeline"
   git remote add origin https://github.com/xiaguowei-simon/global-news-hub.git
   git push -u origin main
   ```
3. 在 GitHub 仓库页面配置 **Pages**：
   - 打开 **Settings → Pages → Build and deployment**
   - 将 **Source** 设为 **GitHub Actions**
4. 配置 **Actions 写入权限**（供定时 RSS 同步提交更新的静态 JSON）：
   - 打开 **Settings → Actions → General → Workflow permissions**
   - 确认 `sync-feeds.yml` 已声明 `permissions: contents: write`（仓库层需允许 GitHub Actions 创建提交）。
5. 手动触发一次验证：
   - 进入 **Actions → Sync Official RSS Feeds → Run workflow**，等待同步完成并自动触发 **Deploy GitHub Pages**。
   - 访问 `https://xiaguowei-simon.github.io/global-news-hub/` 验证实时数据与 PWA 安装。

---

## 三、频率、限额与维护成本说明

| 维度 | 配置与策略 | 说明 |
| :--- | :--- | :--- |
| 抓取频率 | `cron: '15 */2 * * *'`（每 2 小时） | 兼顾时效性与极低服务器压力；支持页面内手动刷新或 Actions 手动触发 |
| 请求礼貌性 | 并发上限 6、12s 超时、明确 User-Agent | 仅请求官方 RSS/RDF XML，不抓取正文页，不绕过付费墙 |
| 存储体积 | 每日归档自动保留最近 30 天 | `scripts/fetch-feeds.mjs` 自动清理超过 30 天的旧归档，避免仓库膨胀 |
| 扩展新媒体 | 编辑 `scripts/media-catalog.json` | 添加新媒体并执行 `npm run feeds:verify` 实测连通性后提交即可 |

---

## 四、iPhone / Android 安装为 PWA

- **iPhone (Safari)**：打开线上地址 → 点击底部「分享」按钮 → 选择「添加到主屏幕」→ 自动全屏运行并适配刘海屏与底部安全区。
- **Android / 桌面 Chrome & Edge**：点击顶栏「安装 PWA」按钮或地址栏安装图标即可离线缓存应用壳与最新新闻快照。
