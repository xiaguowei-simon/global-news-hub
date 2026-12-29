---
name: verify
description: Run and verify Global News Hub from a fresh state like a real user before opening a PR.
---

# Verify

Run these steps after any non-trivial change and include the actual command output in your final summary / PR description.

1. Run the deterministic check entrypoint:
   ```bash
   bash scripts/check.sh
   ```
2. Start the built app locally without a GUI screen:
   ```bash
   npx vite preview --host 127.0.0.1 --port 4173
   ```
3. Verify the real rendered entry and at least one negative/empty-state path:
   - Open `http://127.0.0.1:4173/global-news-hub/` (matching `VITE_BASE_PATH`) and confirm HTTP 200, zero console/page errors, live articles rendering across the 8 editorial sections, and clear Demo Mode banner when switched to Demo.
   - Enter an unmatched search query (e.g. `zzzznonexistentquery`) and confirm the empty-state message + reset button render cleanly.
4. Stop the preview server cleanly and report the exact commands run and observed output.
