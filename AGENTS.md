## Learned User Preferences

- Communicates in Russian but accepts English deliverables
- Wants agents to proceed autonomously in the no-questions task variant (task-paper-en.md)

## Learned Workspace Facts

- Workspace is a "Design with AI" workshop for benchmarking AI models on UI design tasks
- Product being designed: "Recipe Scaler" — a recipe scaling/cooking assistant app (recipe-scaler.ru)
- Design outputs go to Paper MCP (app.paper.design) and Figma MCP
- Experiment tests models × agents: Claude Code, Codex, Cursor, OpenCode, Kilo Code, Antigravity
- Screen sizes: desktop 1400px, mobile 375px, promo 1400px
- Pregenerated images for illustrations at adjacent directory `design with ai-tmp`

## Deployment

- Deploy the site only via the script from the repo root: `./deploy.sh` (build + rsync + verify; wraps the local-only `site/ansible/deploy-files.yml`). `./deploy.sh --skip-build` redeploys the existing `dist/` without rebuilding.
- A successful deploy deletes `site/dist` and the PNGs in `tmp/download` that are byte-identical to `site/data/source-png`. A failed deploy keeps them, so `--skip-build` is for retrying a failed deploy or deploying a manual build.
- Do not deploy with manual rsync/ssh — the playbook is the single source of truth.
- Live URL after deploy: https://mikeozornin.ru/recipe-scaler-bench/
