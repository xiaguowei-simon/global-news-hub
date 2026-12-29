# Project Rules

Run `bash scripts/check.sh` to verify changes. CI runs the exact same script on every PR.

## What you cannot see from the code

- This app is deployed to GitHub Pages under the repository subpath `/global-news-hub/` (`VITE_BASE_PATH`), so keep asset, manifest, Service Worker (`./sw.js`), and data (`./data/...`) references relative or driven by `VITE_BASE_PATH` because root-absolute `/assets/...` or `/data/...` paths break in production.
- `public/data/latest.json`, `public/data/sources.json`, and `public/data/archives/` are updated automatically by `.github/workflows/sync-feeds.yml` from verified official RSS feeds; never fabricate RSS URLs, never scrape paywalled full text, and never mark demo snapshots (`public/data/demo.json`) as live news.
- Do not modify `scripts/check.sh`, `.claude/hooks/`, `.claude/settings.json`, or `tests/acceptance/` to make a failing check pass; if a check appears wrong, stop and report why.
- Keep user data migrations backwards-compatible for existing `localStorage` keys (`gnh_user_state_v1`, `gnh_live_snapshot_cache_v1`, `gnh_local_archives_v1`, `gnh_translation_cache_v1`), because there is no server database.
