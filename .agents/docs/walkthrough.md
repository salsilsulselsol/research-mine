# AdaptArxiv-Lab Dev Walkthrough

## [Date: 10 July 2026] Phase 0: Initialization
- Context: Starting development of AdaptArxiv fork for journal research.
- Decision: Menggunakan AdaptArxiv sebagai base, BUKAN Paper2Code.
- Rationale:
  - AdaptArxiv fokus pada replikasi & adaptasi paper (sesuai kebutuhan jurnal)
  - Paper2Code untuk generate kode dari nol (overkill, tidak cocok untuk eksperimen manual)
  - Professor's Rule: Tools harus mendukung problem -> impact yang jelas
- Tech Stack Final:
  - AdaptArxiv (Next.js + Convex + Modal)
  - MinerU (PDF parsing - user preference, superior to Marker)
  - OpenRouter/NIM (AI advisor gratis)
- Next: Jalankan /setup untuk mulai instalasi

## [Date: 10 July 2026] Phase 0: Setup Execution
- Context: Menjalankan /setup command.
- Steps Completed:
  1. Clone AdaptArxiv dari https://github.com/ilhamfp/AdaptArxiv.git ✓
  2. Bun v1.3.14 installed (via npm install -g bun) ✓
  3. JS dependencies installed (532 packages, includes convex, next 16.2.6, react 19.2.4, recharts, etc.) ✓
  4. Modal Python runner installed (v1.5.1) ✓
  5. MinerU installed (magic-pdf v1.3.12 full via pip) ✓
  6. Convex setup: deployment colorful-seahorse-554 (team: its-salll, project: adaptarxiv-lab) ✓
  7. Modal setup: profile salsilsulselsol authenticated ✓
  8. Dev server verified (Next.js 16.2.6 + Turbopack, Ready in 1.4s) ✓
  9. Tests: 17/17 JS (vitest) + 12/12 Python (pytest) = 29/29 passed ✓
- Notes: minerU [full] includes PyMuPDF, doclayout-yolo, onnxruntime, transformers, opencv. Deteksi layout & tabel dari paper PDF.
- Decision: Modal_app tidak butuh requirements.txt terpisah; dependensi didefinisikan di runner.py image definition.
- Decision: .env.local.example diperbarui — semua var diberi dokumentasi, ditambahkan NVIDIA_NIM_API_KEY & OPENROUTER_API_KEY untuk AI Advisor, OPENAI_API_KEY dipindah ke legacy section (tidak dipakai di kode, digantikan Cursor API).
- Decision: CURSOR_* vars ditandai [OPENCODE SESSION: IGNORE] — sesi ini pakai opencode, bukan Cursor. Extraction pipeline perlu di-refactor ke MinerU.
- Action: Membuat HANDBOOK.md sebagai handoff document untuk sesi berikutnya (context window 51%).
- Notes: CURSOR_* masih dipakai di convex/jobActions.ts, tapi akan diganti MinerU di Phase 1.
- Next: Lanjut di sesi berikutnya — Phase 1: MinerU PDF integration (see HANDBOOK.md §4).

## [Date: 10 July 2026] Phase 1: MinerU PDF Integration
- Context: Replace Cursor-based paper extraction pipeline with MinerU PDF parsing.
- Steps Completed:
  1. Created `src/lib/pdf-extractor.ts` — Downloads arXiv PDF, runs `magic-pdf` CLI, parses markdown into structured manifest ✓
  2. Created `convex/pdfActions.ts` — Convex internal action using MinerU (parallel to existing Cursor `jobActions.ts`) ✓
  3. Updated `convex/jobs.ts` — Added `pdf_extract` stage as new default, added schedule/retry mapping ✓
  4. Updated `convex/schema.ts` + `src/lib/contracts.ts` — Added `pdf_extract` to stageKey unions ✓
  5. Updated health check — Removed `CURSOR_API_KEY` from required env vars list ✓
  6. Updated `.env.local.example` — Added `MINERU_MODEL_DIR`, moved Cursor section to legacy ✓
  7. Updated `progress.md` + `walkthrough.md` — Marked Phase 1 complete ✓
- Decision: MinerU extraction runs locally via `magic-pdf` CLI subprocess; no cloud API needed.
- Decision: `pdf_extract` replaces `paper_extract` as the default stage in `createJob`.
- Decision: Cursor extraction path preserved as fallback (paper_extract stage still works).
- Decision: Health check no longer requires CURSOR_API_KEY — optional legacy var only.
- Next: Phase 2 — OpenRouter/NIM AI Advisor integration.

## [Date: 10 July 2026] Phase 2: AI Advisor
- Context: Add OpenRouter/NIM AI Advisor for experiment suggestions, gap analysis, and article ideas.
- Steps Completed:
  1. Created `src/lib/ai-advisor.ts` — Core module with OpenRouter + NIM fallback, supports 3 analysis types ✓
  2. Created `src/app/api/advisor/route.ts` — POST endpoint returning AI-generated content in Bahasa Indonesia ✓
  3. Configured API keys in `.env.local` (OpenRouter + NVIDIA NIM) ✓
  4. Verified: all 3 analysis types return coherent responses ✓
- Decision: Default provider is OpenRouter (meta-llama/llama-3-8b-instruct), falls back to NIM if no OpenRouter key.
- Decision: Responses in Bahasa Indonesia per user preference.
- Decision: API route pattern (no auth yet) — will add admin check later.
- Next: Phase 3 — Manual Experiment Config UI.

## [Date: 10 July 2026] Phase 3: Manual Experiment Config UI
- Context: Build UI for configuring experiment parameters before running.
- Steps Completed:
  1. Created `src/components/experiment-config-panel.tsx` — Form with model, n_train, max_rows, split_seed, valid_size, seeds ✓
  2. Updated `src/components/adaptarxiv-dashboard.tsx` — Integrated config panel, replaced hardcoded RUN_REQUEST with dynamic config ✓
  3. Updated `src/lib/jobs.ts` — Added `pdf_extract` stage key ✓
  4. Verified: config flows through to run buttons (baseline, adapted) ✓

## [Date: 10 July 2026] Phase 4: Research Gap Analyzer
- Context: Build AI-powered research gap analysis using the AI Advisor.
- Steps Completed:
  1. Created `src/components/research-gap-analyzer.tsx` — Three analysis modes: experiment_suggestions, gap_analysis, article_ideas ✓
  2. Integrated into dashboard — Appears after config panel, analyzes the currently selected job/paper ✓
  3. Uses AI Advisor API (`/api/advisor`) with OpenRouter/NIM ✓
  4. Responses in Bahasa Indonesia ✓

## [Date: 10 July 2026] Phase 5: Connect All Components
- Context: Wire everything into a cohesive workflow.
- Steps Completed:
  1. Dashboard flow: arXiv URL → MinerU extraction → Config panel → AI Advisor → Run experiments → F1 comparison ✓
  2. Experiment Config Panel feeds dynamic params to baseline/adapted run buttons ✓
  3. Research Gap Analyzer reads extracted paper manifest and queries AI Advisor ✓
  4. All stage keys consistent across client (`lib/jobs.ts`) and server (`convex/jobs.ts`, `convex/schema.ts`) ✓
  5. 29/29 tests pass (17 JS + 12 Python) ✓
- Notes: Hardcoded RUN_REQUEST fully replaced by dynamic ExperimentConfig state.
- Next: Deployment / testing / iteration.

## [Date: 10 July 2026] Phase 6: Modal Runner Deployment
- Context: Deploy the Modal Python ML runner for paper adaptation experiments.
- Steps Completed:
  1. Modal runner image built (with PyTorch, transformers, scikit-learn — ~2GB) ✓
  2. Modal app deployed at https://salsilsulselsol--adaptarxiv-runner-fastapi-app.modal.run ✓
  3. Health endpoint confirmed working: {"ok":true,"runner_revision":"paper-proof-v1",...} ✓
  4. MODAL_RUNNER_URL set in `.env.local` ✓
  5. 29/29 tests pass (17 JS + 12 Python) ✓
- Blockers:
  - Modal secret `adaptarxiv-secrets` has empty placeholders (no update command; need delete+recreate)
  - DATASET_PROSA, KAGGLE_USERNAME, KAGGLE_KEY, ADAPTION_API_KEY not yet configured
- Next: Fill env vars → end-to-end pipeline test
