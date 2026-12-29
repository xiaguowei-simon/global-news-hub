# Review instructions

Failure in this repo means a broken GitHub Pages subpath (`/global-news-hub/` assets/data 404 or blank page), lost local user data (`localStorage` schema regression), broken PWA offline caching, fabricated RSS sources or fake AI translations, demo data masquerading as live news, or weakened verification checks. Those are always Important.

- Every claim about behavior must cite a file and line number as evidence.
- If a bug is part of a repeated pattern, call out the pattern so every instance gets fixed.
- When Vite config, `manifest.webmanifest`, `sw.js`, or `./data/` URLs change, verify that subpath hosting (`/global-news-hub/`) still resolves all assets and snapshots.
- Skip lockfiles, generated RSS snapshots under `public/data/`, and anything `scripts/check.sh` / CI already verifies.
- Style and naming suggestions are a Nit. Report at most 5 Nits per review.
