# AdaptArxiv-Lab Dev Progress

## Current Dev Phase
[x] Phase 0: Initial Setup & Clone
[x] Phase 1: Integrate MinerU for PDF parsing
[x] Phase 2: Add OpenRouter/NIM AI Advisor
[x] Phase 3: Build Manual Experiment Config UI
[x] Phase 4: Add Research Gap Analyzer
[x] Phase 5: Connect all components

## Blockers / Bugs
- env vars belum lengkap: DEMO_ADMIN_PASSWORD, ADAPTION_API_KEY, MODAL_RUNNER_URL, dll.

## Completed Features
- [x] Project folder created (adaptarxiv-lab)
- [x] AdaptArxiv repo cloned
- [x] Bun v1.3.14 installed
- [x] JS dependencies installed (532 packages via bun)
- [x] Modal Python runner installed (v1.5.1)
- [x] MinerU installed (magic-pdf v1.3.22 full via pip)
- [x] Convex setup (deployment: colorful-seahorse-554)
- [x] Modal setup (profile: salsilsulselsol)
- [x] Dev server verified (Next.js 16.2.6 ready)
- [x] 17/17 JS tests passed
- [x] 12/12 Modal Python tests passed
- [x] `src/lib/pdf-extractor.ts` — MinerU wrapper for arXiv PDF → structured manifest
- [x] `convex/pdfActions.ts` — Convex internal action using MinerU extraction
- [x] `convex/jobs.ts` — updated with `pdf_extract` stage (new default)
- [x] Health check — removed `CURSOR_API_KEY` from required env vars
- [x] `.env.local.example` — replaced Cursor section with MinerU config
- [x] `src/lib/ai-advisor.ts` — AI Advisor with OpenRouter + NIM fallback
- [x] `src/app/api/advisor/route.ts` — API endpoint for AI Advisor (gap_analysis, experiment_suggestions, article_ideas)
- [x] OpenAI/NVIDIA API keys configured in `.env.local`
- [x] `src/components/experiment-config-panel.tsx` — Manual experiment config UI (model, seeds, params)
- [x] `src/components/research-gap-analyzer.tsx` — AI-powered gap analysis, experiment suggestions, article ideas
- [x] Dashboard integration — Config panel + analyzer wired into main dashboard
- [x] `src/lib/jobs.ts` — updated STAGE_KEYS with `pdf_extract`
- [x] Modal runner deployed: https://salsilsulselsol--adaptarxiv-runner-fastapi-app.modal.run
- [x] Health endpoint OK
- [x] MODAL_RUNNER_URL set in `.env.local`
- [x] 29/29 tests passed (17 JS + 12 Python)

## Remaining
- [ ] Fill Modal secret `adaptarxiv-secrets` (delete+recreate with proper values)
- [ ] Set DATASET_PROSA, KAGGLE_USERNAME, KAGGLE_KEY, ADAPTION_API_KEY
- [ ] End-to-end pipeline test: extraction → advisor → config → run → results
- [ ] Dev server restart
