# Continue Prompt — Next Session

Kamu melanjutkan pengembangan **AdaptArxiv-Lab**, fork AdaptArxiv untuk eksperimen adaptasi paper jurnal.

## Stack
Next.js 16 App Router + Convex (`colorful-seahorse-554`, team: its-salll) + Modal (`salsilsulselsol`) + MinerU (`magic-pdf`) + OpenRouter/NIM

## Status: Semua Phase Selesai
- [x] Phase 1: MinerU PDF extraction (`src/lib/pdf-extractor.ts`, `convex/pdfActions.ts`)
- [x] Phase 2: AI Advisor OpenRouter+NIM (`src/lib/ai-advisor.ts`, `src/app/api/advisor/route.ts`)
- [x] Phase 3: Experiment Config UI (`src/components/experiment-config-panel.tsx`)
- [x] Phase 4: Research Gap Analyzer (`src/components/research-gap-analyzer.tsx`)
- [x] Phase 5: All components wired in dashboard (`src/components/adaptarxiv-dashboard.tsx`)
- [x] Phase 6: Modal runner deployed at `https://salsilsulselsol--adaptarxiv-runner-fastapi-app.modal.run`
- [x] Health endpoint OK, 29/29 tests pass (17 JS + 12 Python)

## Blocker Utama
1. **Modal secret `adaptarxiv-secrets`** — cuma bisa di `modal secret delete` (interaktif, perlu `echo y |` via PowerShell) lalu `modal secret create`. Isinya: `DATASET_PROSA`, `KAGGLE_USERNAME`, `KAGGLE_KEY`, `ADAPTION_API_KEY`, `MODAL_RUNNER_URL`, `OPENAI_API_KEY` (placeholder).
2. **Env vars** — `DATASET_PROSA`, `KAGGLE_USERNAME`, `KAGGLE_KEY`, `ADAPTION_API_KEY` belum diisi (minta ke user).
3. **Pipeline end-to-end** belum diuji (butuh Modal URL + env vars + dev server running).
4. Dev server perlu `bun run dev` + `npx convex dev` (2 terminal).

## Key Files
- `src/lib/pdf-extractor.ts` — MinerU wrapper (download arXiv PDF → `magic-pdf` → structured manifest)
- `convex/pdfActions.ts` — Convex action panggil MinerU (stage: `pdf_extract` — default baru)
- `convex/jobs.ts` — Job stages: pdf_extract → paper_extract (fallback) → run_baseline → run_adapted → compare
- `src/lib/ai-advisor.ts` — AI Advisor (OpenRouter `meta-llama/llama-3-8b-instruct` primary, NIM fallback)
- `src/components/experiment-config-panel.tsx` — Form: model, n_train, seeds, max_rows, valid_size
- `src/components/research-gap-analyzer.tsx` — 3 analysis buttons → `/api/advisor`
- `modal_app/runner.py` — FastAPI di Modal: /health (OK), /run/baseline, /run/adapted, /run/compare
- `.env.local` — MODAL_RUNNER_URL sudah diisi dengan URL deployment

## Commands
```bash
bun run dev              # Next.js (localhost:3000)
npx convex dev           # Convex
npx vitest run           # 17 JS tests
python -m pytest modal_app/tests/ -v  # 12 Python tests
modal deploy modal_app/runner.py  # Redeploy
modal secret delete adaptarxiv-secrets  # Hapus (perlu prompt 'y')
modal secret create adaptarxiv-secrets KEY=val  # Buat ulang
```

## Docs
- `progress.md` — status & blockers
- `walkthrough.md` — kronologi lengkap
- `HANDBOOK.md` — referensi arsitektur
