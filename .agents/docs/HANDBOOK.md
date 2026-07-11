# AdaptArxiv-Lab — Project Handbook

> Comprehensive reference for continuing development across sessions.
> Created: 10 July 2026 | Stack: Next.js 16 + Convex + Modal + MinerU + OpenRouter/NIM

---

## 1. Project Structure

```
C:\projects\adaptarxiv-lab\
├── src/                        # Next.js 16 App Router (frontend + API routes)
│   ├── app/
│   │   ├── api/health/route.ts     # Health check endpoint
│   │   ├── api/session/route.ts    # Admin session auth
│   │   ├── api/advisor/route.ts    # AI Advisor (gap analysis, etc.)
│   │   └── layout.tsx / page.tsx   # App pages
│   ├── components/
│   │   ├── adaptarxiv-dashboard.tsx     # Main dashboard (all components wired)
│   │   ├── experiment-config-panel.tsx  # Experiment config form
│   │   └── research-gap-analyzer.tsx    # AI-powered gap analysis UI
│   └── lib/
│       ├── env.ts                  # Runtime env getter + getMissingEnv()
│       ├── repository.ts           # Convex client wrapper
│       ├── contracts.ts            # Modal run result parsers
│       ├── jobs.ts / job-*.ts      # Job/run helpers (STAGE_KEYS: pdf_extract, ...)
│       ├── paper.ts                # Paper metadata helpers
│       ├── pdf-extractor.ts        # MinerU wrapper (download PDF → magic-pdf → manifest)
│       └── ai-advisor.ts           # AI Advisor (OpenRouter primary, NIM fallback)
├── convex/                     # Convex backend (real-time DB + actions)
│   ├── schema.ts               # Database schema (includes pdf_extract stage key)
│   ├── adaptarxiv.ts           # Convex queries/mutations
│   ├── jobs.ts                 # Job management (pdf_extract = default stage)
│   ├── jobActions.ts           # Cursor-based paper extraction actions (fallback)
│   ├── pdfActions.ts           # MinerU-based extraction actions (new default)
│   └── _generated/             # Auto-generated Convex bindings
├── modal_app/                  # Modal Python ML runner (FastAPI ASGI)
│   ├── runner.py               # Main Modal app (train/eval/adaption endpoints)
│   ├── paper_harness.py        # Paper-faithful preprocessing + validation
│   ├── validation.py           # Adapted row validation logic
│   └── tests/                  # pytest tests (12 tests)
├── scripts/
│   ├── generate_logo_kit.py
│   └── playwright_smoke.py
├── progress.md                 # Dev tracker (high-level status)
├── walkthrough.md              # Chronological dev log
├── continue_prompt.md          # Next session kickstart prompt
└── HANDBOOK.md                 # ← You are here
```

---

## 2. Current State (All Phases Complete)

### Phase 1 — MinerU PDF Extraction ✅
- `src/lib/pdf-extractor.ts` — Downloads arXiv PDF, runs `magic-pdf` CLI, parses markdown → structured manifest
- `convex/pdfActions.ts` — Convex internal action calling MinerU
- `convex/jobs.ts` — Added `pdf_extract` stage (new default, replaces `paper_extract`)
- `convex/schema.ts` + `src/lib/contracts.ts` — Stage key unions updated

### Phase 2 — AI Advisor ✅
- `src/lib/ai-advisor.ts` — OpenRouter (`meta-llama/llama-3-8b-instruct`) primary, NVIDIA NIM fallback
- `src/app/api/advisor/route.ts` — POST endpoint: `gap_analysis`, `experiment_suggestions`, `article_ideas`
- Responses in **Bahasa Indonesia**
- API keys configured in `.env.local`

### Phase 3 — Experiment Config UI ✅
- `src/components/experiment-config-panel.tsx` — Form: model, n_train, max_rows, split_seed, valid_size, seeds
- Dashboard integrated — replaces hardcoded RUN_REQUEST with dynamic state

### Phase 4 — Research Gap Analyzer ✅
- `src/components/research-gap-analyzer.tsx` — 3 analysis buttons, reads paper manifest, calls AI Advisor

### Phase 5 — Connected Components ✅
- Dashboard flow: arXiv URL → MinerU extraction → Config panel → AI Advisor → Run experiments → F1 comparison
- All stage keys consistent across client (`lib/jobs.ts`) and server (`convex/jobs.ts`, `convex/schema.ts`)

### Phase 6 — Modal Runner Deployed ✅
- **URL:** `https://salsilsulselsol--adaptarxiv-runner-fastapi-app.modal.run`
- Health endpoint OK: `{"ok":true,"runner_revision":"paper-proof-v1",...}`
- `MODAL_RUNNER_URL` set in `.env.local`
- 29/29 tests pass (17 JS + 12 Python)

### Environment (`.env.local`)
```env
CONVEX_DEPLOYMENT=dev:colorful-seahorse-554
NEXT_PUBLIC_CONVEX_URL=https://colorful-seahorse-554.convex.cloud
MODAL_RUNNER_URL=https://salsilsulselsol--adaptarxiv-runner-fastapi-app.modal.run
OPENROUTER_API_KEY=<set>
NVIDIA_NIM_API_KEY=<set>
DEMO_ADMIN_PASSWORD=admin123
```
Missing: `DATASET_PROSA`, `KAGGLE_USERNAME`, `KAGGLE_KEY`, `ADAPTION_API_KEY`

### Blockers
1. Modal secret `adaptarxiv-secrets` has empty placeholders (no `update` cmd; need `delete` + `create`)
2. `DATASET_PROSA`, `KAGGLE_USERNAME`, `KAGGLE_KEY`, `ADAPTION_API_KEY` not configured
3. End-to-end pipeline not yet tested

---

## 3. Architecture Decisions

### Tech Stack (LOCKED)
| Layer | Choice | Rationale |
|-------|--------|-----------|
| Frontend | Next.js 16 App Router + React 19 + Tailwind 4 | Existing project base |
| Backend/DB | Convex | Real-time, no SQL setup |
| ML Runner | Modal (Python ASGI) | GPU-backed, serverless |
| PDF Parser | **MinerU** (magic-pdf) | Superior layout/table/formula extraction |
| AI Advisor | OpenRouter **or** NVIDIA NIM | Free tiers |
| Package Mgr | Bun (JS) / pip (Python) | |

### What We Are NOT Using
- ❌ **Paper2Code** — generates code from scratch (overkill)
- ❌ **Marker** — inferior to MinerU per user preference
- ❌ **Cursor** — this project uses opencode; CURSOR_* vars ignored
- ❌ **OpenAI API** — replaced by OpenRouter/NIM

### Key Code Patterns
- **Convex default stage** is `pdf_extract` (MinerU); `paper_extract` (Cursor) preserved as fallback
- **Modal runner** defines Python deps inline in Modal Image (torch, transformers, scikit-learn, adaption, kaggle, pandas)
- **Health check** (`src/app/api/health/route.ts`) no longer requires CURSOR_API_KEY

---

## 4. Next Steps

### Immediate
1. `echo y | modal secret delete adaptarxiv-secrets` (PowerShell workaround for interactive prompt)
2. `modal secret create adaptarxiv-secrets KEY1=val1 KEY2=val2 ...` with real values
3. Get DATASET_PROSA, KAGGLE_USERNAME, KAGGLE_KEY, ADAPTION_API_KEY from user
4. Test end-to-end: arXiv URL → extraction → advisor → config → run → results

### Testing
```bash
npx vitest run                # 17 JS tests
python -m pytest modal_app/tests/ -v  # 12 Python tests
```

---

## 5. Key Commands

```bash
bun run dev              # Next.js dev server (localhost:3000)
npx convex dev           # Convex dev
npx vitest run           # JS tests
python -m pytest modal_app/tests/ -v  # Python tests
modal deploy modal_app/runner.py  # Redeploy Modal app
modal secret create adaptarxiv-secrets KEY=val  # Create secret
modal logs adaptarxiv-runner  # View Modal logs
```

---

## 6. .env Vars Quick Reference

| Var | Status | Needed For |
|-----|--------|------------|
| CONVEX_DEPLOYMENT | ✅ Set | Convex connection |
| NEXT_PUBLIC_CONVEX_URL | ✅ Set | Frontend Convex client |
| NEXT_PUBLIC_CONVEX_SITE_URL | ✅ Set | Convex site URL |
| MODAL_RUNNER_URL | ✅ Set | Trigger Modal runs from frontend |
| OPENROUTER_API_KEY | ✅ Set | AI Advisor primary |
| NVIDIA_NIM_API_KEY | ✅ Set | AI Advisor fallback |
| DEMO_ADMIN_PASSWORD | ✅ Set | Admin page access (admin123) |
| ADAPTION_API_KEY | ❌ Missing | Adaption Labs data pipeline |
| DATASET_PROSA | ❌ Missing | Paper dataset (or Kaggle fallback) |
| KAGGLE_USERNAME | ❌ Missing | Kaggle dataset access |
| KAGGLE_KEY | ❌ Missing | Kaggle API key |
| CURSOR_* | 🚫 Ignore | Not used (opencode session) |
