# AdaptArxiv-Lab

**Research gap analysis & paper idea generator.**

Drop an arXiv link, get AI-powered analysis: research gaps, experiment suggestions, and article ideas — powered by OpenRouter or NVIDIA NIM.

## Features

- **Gap Analysis** — Identifies limitations, unanswered questions, and improvement areas
- **Experiment Suggestions** — Recommends model comparisons, ablation studies, and configurations
- **Article Ideas** — Generates follow-up research directions and journal article angles

## Stack

- Next.js 16, React 19, Bun, Tailwind, shadcn/ui
- AI via OpenRouter (default) or NVIDIA NIM
- Convex for job state & paper records
- arXiv API + pdf-parse for paper metadata & full-text extraction

## Local Setup

```bash
cp .env.local.example .env.local
```

Fill `.env.local` with your OpenRouter API key:

```
OPENROUTER_API_KEY=your_key_here
```

```bash
bun install
bun dev
```

## Convex

```bash
bunx convex dev
```

## Verification

```bash
bun run test
bun run lint
```
