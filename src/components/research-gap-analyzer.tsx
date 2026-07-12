"use client";

import { useState } from "react";
import {
  BookOpen,
  CheckCircle2,
  Cpu,
  FileCode2,
  GitFork,
  Layers,
  Lightbulb,
  Loader2,
  Sparkles,
  Trophy,
} from "lucide-react";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import type { PaperInfo } from "@/lib/ai-advisor";
import { MarkdownRenderer } from "@/components/markdown-renderer";

/* ------------------------------------------------------------------ */
/*  Types                                                              */
/* ------------------------------------------------------------------ */

type PaperScore = {
  paperIndex: number;
  score: number;
  reason: string;
  codeAvailable: boolean;
  datasetAccessible: boolean;
  computeNeeded: string;
};

type WinnerInfo = {
  paperIndex: number;
  explanation: string;
  approach: string;
  tools: string;
  steps: string;
};

type FeasibilityResult = {
  scores: PaperScore[];
  winner: WinnerInfo | null;
  allNotDoable?: boolean;
  message?: string;
};

type DeepStepState = {
  label: string;
  status: "pending" | "running" | "done" | "error";
  result?: string;
};

/* ------------------------------------------------------------------ */
/*  Helpers                                                            */
/* ------------------------------------------------------------------ */

function parseFeasibilityJson(raw: string): FeasibilityResult | null {
  let json = raw;
  const codeMatch = raw.match(/```(?:json)?\s*([\s\S]*?)```/);
  if (codeMatch) json = codeMatch[1];

  const firstBrace = json.indexOf("{");
  const lastBrace = json.lastIndexOf("}");
  if (firstBrace !== -1 && lastBrace > firstBrace)
    json = json.slice(firstBrace, lastBrace + 1);

  const tryParse = (s: string): FeasibilityResult | null => {
    try {
      const parsed = JSON.parse(s);
      if (parsed.scores && Array.isArray(parsed.scores)) return parsed;
    } catch {
      /* ignore */
    }
    return null;
  };

  return (
    tryParse(json) ??
    tryParse(
      json
        .replace(/[\u201C\u201D]/g, '"')
        .replace(/[\u2018\u2019]/g, "'")
        .replace(/,\s*}/g, "}")
        .replace(/,\s*]/g, "]"),
    ) ??
    null
  );
}

function scoreColor(s: number) {
  return s >= 8 ? "text-emerald-500" : s >= 6 ? "text-amber-500" : "text-red-500";
}

/* ------------------------------------------------------------------ */
/*  DeepResearchAnalyzer — ReAct chain                                 */
/* ------------------------------------------------------------------ */

function DeepResearchAnalyzer({ paper }: { paper: PaperInfo }) {
  const [expanded, setExpanded] = useState(false);
  const [steps, setSteps] = useState<DeepStepState[]>([
    { label: "Analisis Kesenjangan", status: "pending" },
    { label: "Eksplorasi Metode Alternatif", status: "pending" },
    { label: "Implementation Plan", status: "pending" },
    { label: "Perbaikan & Finalisasi", status: "pending" },
  ]);
  const [fullOutput, setFullOutput] = useState<string | null>(null);
  const [running, setRunning] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function searchRelatedPapers(): Promise<string> {
    const words = paper.title
      .replace(/[^a-zA-Z0-9\s]/g, "")
      .split(/\s+/)
      .filter((w) => w.length > 3)
      .slice(0, 6);
    if (words.length === 0) return "";
    const query = words.join("+");
    try {
      const res = await fetch(`/api/search?q=${query}&max=5`);
      const data = await res.json();
      if (!data.ok || !data.papers?.length) return "";
      return data.papers
        .filter((p: { id: string }) => p.id !== paper.arxivUrl?.split("/").pop())
        .slice(0, 3)
        .map(
          (p: { title: string; authors: string[]; absUrl: string }) =>
            `- **${p.title}** (${p.authors?.[0] ?? "?"}) — ${p.absUrl}`,
        )
        .join("\n");
    } catch {
      return "";
    }
  }

  async function runDeepAnalysis() {
    setRunning(true);
    setError(null);
    setExpanded(true);
    setFullOutput(null);

    const gaps = await runStep(0, "gap_analysis");
    if (!gaps) return;

    const relatedPapers = await searchRelatedPapers();
    const altContext = relatedPapers
      ? `${gaps}\n\n## Paper Terkait (Metode Alternatif)\n${relatedPapers}\n\nBerdasarkan paper-paper di atas dan pengetahuanmu tentang metode lain, jelaskan alternatif metode yang bisa digunakan.`
      : `${gaps}\n\nBerdasarkan pengetahuanmu tentang metode di bidang ini, jelaskan alternatif metode dari paper lain yang bisa dikombinasikan atau menggantikan pendekatan paper utama.`;

    const ideas = await runStep(1, "article_ideas", altContext);
    if (!ideas) return;

    const plan = await runStep(2, "implementation_plan", ideas);
    if (!plan) return;

    const arxivSection = paper.arxivUrl
      ? `\n🔗 **arXiv**: ${paper.arxivUrl}\n`
      : "";

    await runStep(3, "self_critique", `## Gap Analysis\n${gaps}\n\n## Metode Alternatif\n${ideas}\n\n## Rencana Awal\n${plan}\n\n---\nKRITIK rencana awal di atas. SEMUA saran harus tetap feasible dengan free tier: Colab T4, Kaggle P100, Hugging Face free, Drive 15GB, NIM/OpenRouter free, GitHub. Jangan sarankan cluster, kartu kredit, atau GPU enterprise.\n\nKriteria WAJIB:\n\n1. JELAS: aplikasi metode paper ini ke use case LAIN yang masih ringan (bisa di free tier). Misal: validasi silang ke dataset domain lain yang kecil, bukan robotika berat.\n2. SPESIFIK: jangan \"gunakan dataset lebih baik\", tapi \"ganti dataset X dengan Y karena...\"\n3. Jangan gunakan kata: meningkatkan, memperbaiki, lebih efektif, lebih baik, lebih kompleks.\n4. Pake kata: ganti, tambah, pindah, gunakan, implementasi ulang dengan.\n\nHasilkan FINAL plan dengan format:\n\n## Berdasarkan Paper: ${paper.title}${arxivSection}

## Aplikasi ke Use Case Lain (yang masih ringan)
[Jelaskan aplikasi ke domain lain yang masih muat free tier]

## Kelemahan Rencana Awal
1. [Spesifik: bukan \"dataset kurang\" tapi \"DatasetX tidak mencakup...\"]
2. ...
3. ...

## Perbaikan Konkret
- Ganti [A] dengan [B] karena [alasan spesifik]
- Tambah [C] untuk [tujuan spesifik]

## Final Implementation Plan
[Rencana final: target use case jelas & ringan, arsitektur spesifik, dataset konkret & muat free tier, library versi tertentu, mount Drive commands, estimasi resource T4 realistis]

### Catatan
Rencana ini dapat diubah tergantung pertimbangan lanjutan, hasil eksperimen awal, atau ketersediaan resource.`);
  }

  async function runStep(
    idx: number,
    type: string,
    context?: string,
  ): Promise<string | null> {
    setSteps((prev) =>
      prev.map((s, i) => (i === idx ? { ...s, status: "running" } : s)),
    );

    try {
      const body: Record<string, unknown> = {
        paperTitle: paper.title,
        paperAbstract: paper.abstract,
        paperFullText: paper.fullText,
        paperArxivUrl: paper.arxivUrl,
        analysisType: type,
      };
      if (context) body.context = context;

      const res = await fetch("/api/advisor", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(body),
      });
      const data = (await res.json()) as { ok?: boolean; content?: string; error?: string };
      if (!data.ok || !data.content) throw new Error(data.error ?? `${type} failed`);

      setSteps((prev) =>
        prev.map((s, i) =>
          i === idx ? { ...s, status: "done", result: data.content } : s,
        ),
      );
      return data.content;
    } catch (caught) {
      const msg = caught instanceof Error ? caught.message : String(caught);
      setSteps((prev) =>
        prev.map((s, i) => (i === idx ? { ...s, status: "error" } : s)),
      );
      setError(msg);
      setRunning(false);
      return null;
    }
  }

  return (
    <div className="space-y-3">
      <Button
        size="sm"
        variant="default"
        className="w-full"
        onClick={runDeepAnalysis}
        disabled={running}
      >
        {running ? (
          <Loader2 className="mr-1 h-3 w-3 animate-spin" />
        ) : (
          <Layers className="mr-1 h-3 w-3" />
        )}
        {running ? "Running Deep Analysis..." : "Deep Research Analysis"}
      </Button>

      {error && (
        <Alert variant="destructive">
          <AlertTitle>Error</AlertTitle>
          <AlertDescription>{error}</AlertDescription>
        </Alert>
      )}

      {(running || steps.some((s) => s.status !== "pending")) && (
        <div className="space-y-2">
          {steps.map((step, i) => (
            <div key={i}>
              <div className="flex items-center gap-2 text-xs">
                {step.status === "done" ? (
                  <CheckCircle2 className="h-3.5 w-3.5 shrink-0 text-emerald-500" />
                ) : step.status === "running" ? (
                  <Loader2 className="h-3.5 w-3.5 shrink-0 animate-spin text-blue-500" />
                ) : step.status === "error" ? (
                  <span className="flex h-3.5 w-3.5 shrink-0 items-center justify-center rounded-full bg-red-500 text-[8px] text-white font-bold">
                    !
                  </span>
                ) : (
                  <span className="h-3.5 w-3.5 shrink-0 rounded-full border border-muted-foreground/30" />
                )}
                <span
                  className={
                    step.status === "done"
                      ? "text-emerald-600 font-medium"
                      : step.status === "running"
                        ? "text-blue-600 font-medium"
                        : step.status === "error"
                          ? "text-red-600"
                          : "text-muted-foreground"
                  }
                >
                  {step.label}
                </span>
              </div>

              {step.result && (
                <div className="mt-1 rounded-md border bg-muted/30 p-3 text-xs">
                  <MarkdownRenderer content={step.result} />
                </div>
              )}
            </div>
          ))}
        </div>
      )}
    </div>
  );
}

/* ------------------------------------------------------------------ */
/*  SinglePaperAnalyzer                                                */
/* ------------------------------------------------------------------ */

export function SinglePaperAnalyzer({
  paper,
  disabled,
}: {
  paper: PaperInfo | null;
  disabled: boolean;
}) {
  const [result, setResult] = useState<{
    content: string;
    type: string;
  } | null>(null);
  const [loading, setLoading] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [showDeep, setShowDeep] = useState(false);

  async function analyze(type: string) {
    if (!paper) return;
    setLoading(type);
    setError(null);
    setResult(null);
    setShowDeep(false);
    try {
      const response = await fetch("/api/advisor", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          paperTitle: paper.title,
          paperAbstract: paper.abstract,
          paperFullText: paper.fullText,
          paperArxivUrl: paper.arxivUrl,
          technique: paper.technique ?? "",
          baseline: paper.baseline ?? "",
          analysisType: type,
        }),
      });
      const data = (await response.json()) as {
        ok?: boolean;
        content?: string;
        error?: string;
      };
      if (!data.ok || !data.content) {
        throw new Error(data.error ?? "Advisor API error");
      }
      setResult({ content: data.content, type });
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : String(caught));
    } finally {
      setLoading(null);
    }
  }

  return (
    <Card>
      <CardHeader>
        <CardTitle className="flex items-center gap-2 text-sm font-medium">
          <Sparkles className="h-4 w-4" />
          AI Research Advisor
        </CardTitle>
      </CardHeader>
      <CardContent className="space-y-3">
        <div className="flex flex-wrap gap-2">
          <Button
            size="sm"
            variant="outline"
            onClick={() => analyze("experiment_suggestions")}
            disabled={disabled || !paper || loading !== null}
          >
            {loading === "experiment_suggestions" ? (
              <Loader2 className="mr-1 h-3 w-3 animate-spin" />
            ) : null}
            Experiment Suggestions
          </Button>
          <Button
            size="sm"
            variant="outline"
            onClick={() => analyze("gap_analysis")}
            disabled={disabled || !paper || loading !== null}
          >
            {loading === "gap_analysis" ? (
              <Loader2 className="mr-1 h-3 w-3 animate-spin" />
            ) : null}
            Gap Analysis
          </Button>
          <Button
            size="sm"
            variant="outline"
            onClick={() => analyze("article_ideas")}
            disabled={disabled || !paper || loading !== null}
          >
            {loading === "article_ideas" ? (
              <Loader2 className="mr-1 h-3 w-3 animate-spin" />
            ) : null}
            Article Ideas
          </Button>
          <Button
            size="sm"
            variant="outline"
            onClick={() => {
              setShowDeep(true);
              setResult(null);
            }}
            disabled={disabled || !paper}
          >
            <Layers className="mr-1 h-3 w-3" />
            Deep Research
          </Button>
        </div>

        {error ? (
          <Alert variant="destructive">
            <AlertTitle>Error</AlertTitle>
            <AlertDescription>{error}</AlertDescription>
          </Alert>
        ) : null}

        {result ? (
          <div className="rounded-md border bg-muted/30 p-4">
            <MarkdownRenderer content={result.content} />
          </div>
        ) : loading ? (
          <div className="flex items-center gap-2 text-sm text-muted-foreground">
            <Loader2 className="h-3 w-3 animate-spin" />
            Analyzing...
          </div>
        ) : showDeep && paper ? (
          <DeepResearchAnalyzer paper={paper} />
        ) : (
          <p className="text-sm text-muted-foreground">
            {paper
              ? "Click a button above to analyze this paper."
              : "Run a paper extraction first to enable analysis."}
          </p>
        )}
      </CardContent>
    </Card>
  );
}

/* ------------------------------------------------------------------ */
/*  MultiPaperAnalyzer — ranked leaderboard + winner card              */
/* ------------------------------------------------------------------ */

export function MultiPaperAnalyzer({
  papers,
  disabled,
}: {
  papers: PaperInfo[];
  disabled: boolean;
}) {
  const [result, setResult] = useState<string | null>(null);
  const [feasibility, setFeasibility] = useState<FeasibilityResult | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [implPlanResult, setImplPlanResult] = useState<string | null>(null);
  const [implPlanLoading, setImplPlanLoading] = useState(false);
  const [implPlanError, setImplPlanError] = useState<string | null>(null);
  const [deepResearchIndex, setDeepResearchIndex] = useState<number | null>(null);

  async function analyzeFeasibility() {
    if (papers.length < 2) return;
    setLoading(true);
    setError(null);
    setResult(null);
    setFeasibility(null);
    setImplPlanResult(null);
    setImplPlanError(null);
    try {
      const response = await fetch("/api/advisor", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ papers, analysisType: "feasibility" }),
      });
      const data = (await response.json()) as {
        ok?: boolean;
        content?: string;
        error?: string;
      };
      if (!data.ok || !data.content)
        throw new Error(data.error ?? "Advisor API error");
      setResult(data.content);
      setFeasibility(parseFeasibilityJson(data.content));
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : String(caught));
    } finally {
      setLoading(false);
    }
  }

  async function generateImplPlan(paperIndex: number) {
    const paper = papers[paperIndex];
    if (!paper) return;
    setImplPlanResult(null);
    setImplPlanError(null);
    setImplPlanLoading(true);
    try {
      const response = await fetch("/api/advisor", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          paperTitle: paper.title,
          paperAbstract: paper.abstract,
          paperFullText: paper.fullText,
          paperArxivUrl: paper.arxivUrl,
          analysisType: "implementation_plan",
        }),
      });
      const data = (await response.json()) as {
        ok?: boolean;
        content?: string;
        error?: string;
      };
      if (!data.ok || !data.content)
        throw new Error(data.error ?? "Advisor API error");
      setImplPlanResult(data.content);
    } catch (caught) {
      setImplPlanError(caught instanceof Error ? caught.message : String(caught));
    } finally {
      setImplPlanLoading(false);
    }
  }

  const sortedScores = feasibility
    ? [...feasibility.scores].sort((a, b) => b.score - a.score)
    : [];
  const winnerPaper =
    feasibility && feasibility.winner && papers[feasibility.winner.paperIndex]
      ? papers[feasibility.winner.paperIndex]
      : null;

  return (
    <div className="space-y-4">
      {/* Feasibility button */}
      <Card className="border-emerald-500/30">
        <CardHeader>
          <CardTitle className="flex items-center gap-2 text-sm font-medium">
            <Sparkles className="h-4 w-4 text-emerald-500" />
            Multi-Paper Feasibility Analysis
          </CardTitle>
          <CardDescription>
            Compare all {papers.length} papers and find which one is most doable
            with lightweight resources (Colab, single GPU, simple code).
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-3">
          <Button
            size="sm"
            onClick={analyzeFeasibility}
            disabled={disabled || loading}
          >
            {loading ? (
              <Loader2 className="mr-1 h-3 w-3 animate-spin" />
            ) : (
              <Trophy className="mr-1 h-3 w-3" />
            )}
            {loading ? "Analyzing..." : "Which Paper is Most Doable?"}
          </Button>

          {error ? (
            <Alert variant="destructive">
              <AlertTitle>Error</AlertTitle>
              <AlertDescription>{error}</AlertDescription>
            </Alert>
          ) : null}

          {loading ? (
            <div className="flex items-center gap-2 text-sm text-muted-foreground">
              <Loader2 className="h-3 w-3 animate-spin" />
              Menganalisis {papers.length} paper...
            </div>
          ) : null}
        </CardContent>
      </Card>

      {/* Leaderboard */}
      {feasibility && sortedScores.length > 0 && (
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2 text-sm font-medium">
              <Trophy className="h-4 w-4 text-amber-500" />
              Peringkat Feasibility
            </CardTitle>
            <CardDescription>
              Skor 1-10: semakin tinggi, semakin mudah direproduksi di Colab free (T4/L4)
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-2">
            {sortedScores.map((s, i) => {
              const paper = papers[s.paperIndex];
              const isWinner =
                feasibility.winner &&
                s.paperIndex === feasibility.winner.paperIndex;
              return (
                <div
                  key={s.paperIndex}
                  className={`flex items-start gap-3 rounded-lg border p-3 transition-colors ${
                    isWinner
                      ? "border-emerald-500/40 bg-emerald-500/5"
                      : "border-border"
                  }`}
                >
                  <div className="flex shrink-0 flex-col items-center gap-0.5">
                    <span
                      className={`flex size-7 items-center justify-center rounded-full text-xs font-bold ${
                        i === 0
                          ? "bg-amber-500 text-black"
                          : i === 1
                            ? "bg-zinc-400 text-black"
                            : i === 2
                              ? "bg-amber-700 text-white"
                              : "bg-muted text-muted-foreground"
                      }`}
                    >
                      {i === 0 ? <Trophy className="h-3.5 w-3.5" /> : i + 1}
                    </span>
                    {isWinner && (
                      <CheckCircle2 className="h-3 w-3 text-emerald-500" />
                    )}
                  </div>

                  <div className="min-w-0 flex-1">
                    <div className="flex items-start justify-between gap-2">
                      <p className="text-sm font-medium leading-tight">
                        {paper?.title}
                        {isWinner && (
                          <Badge
                            variant="outline"
                            className="ml-2 border-emerald-500/40 bg-emerald-500/10 text-emerald-600 text-[10px]"
                          >
                            TOP PICK
                          </Badge>
                        )}
                      </p>
                      <span
                        className={`shrink-0 text-lg font-bold tabular-nums ${scoreColor(
                          s.score,
                        )}`}
                      >
                        {s.score}
                        <span className="text-xs text-muted-foreground">
                          /10
                        </span>
                      </span>
                    </div>

                    <p className="mt-1 text-xs text-muted-foreground leading-relaxed">
                      {s.reason}
                    </p>

                    <div className="mt-1.5 flex flex-wrap gap-1.5">
                      {s.codeAvailable ? (
                        <Badge
                          variant="outline"
                          className="border-emerald-500/20 bg-emerald-500/5 text-emerald-600 text-[10px]"
                        >
                          <GitFork className="mr-0.5 h-2.5 w-2.5" />
                          Code available
                        </Badge>
                      ) : (
                        <Badge
                          variant="outline"
                          className="border-red-500/20 bg-red-500/5 text-red-600 text-[10px]"
                        >
                          No public code
                        </Badge>
                      )}
                      {s.datasetAccessible ? (
                        <Badge
                          variant="outline"
                          className="border-emerald-500/20 bg-emerald-500/5 text-emerald-600 text-[10px]"
                        >
                          <BookOpen className="mr-0.5 h-2.5 w-2.5" />
                          Dataset ready
                        </Badge>
                      ) : (
                        <Badge
                          variant="outline"
                          className="border-amber-500/20 bg-amber-500/5 text-amber-600 text-[10px]"
                        >
                          Dataset needed
                        </Badge>
                      )}
                      <Badge
                        variant="outline"
                        className="border-blue-500/20 bg-blue-500/5 text-blue-600 text-[10px]"
                      >
                        <Cpu className="mr-0.5 h-2.5 w-2.5" />
                        {s.computeNeeded}
                      </Badge>
                    </div>

                    <div className="mt-2">
                      <Button
                        size="sm"
                        variant="ghost"
                        className="h-7 text-xs"
                        onClick={() =>
                          setDeepResearchIndex(
                            deepResearchIndex === s.paperIndex
                              ? null
                              : s.paperIndex,
                          )
                        }
                      >
                        <Layers className="mr-1 h-3 w-3" />
                        Deep Research
                      </Button>
                    </div>

                    {deepResearchIndex === s.paperIndex && paper && (
                      <div className="mt-2 border-t pt-2">
                        <DeepResearchAnalyzer paper={paper} />
                      </div>
                    )}
                  </div>
                </div>
              );
            })}
          </CardContent>
        </Card>
      )}

      {/* Tidak ada yang doable */}
      {feasibility?.allNotDoable && (
        <Alert className="border-amber-500/30 bg-amber-500/5">
          <AlertTitle className="text-amber-600">
            Tidak Ada Paper yang Doable
          </AlertTitle>
          <AlertDescription className="text-amber-700">
            {feasibility.message || "Semua paper terlalu kompleks untuk Colab free tier."}
            <div className="mt-2 text-xs text-amber-600">
              Coba ambil lebih banyak paper (atur jumlah &gt;7) dan ulangi analisis.
            </div>
          </AlertDescription>
        </Alert>
      )}

      {/* Winner detail card */}
      {feasibility && !feasibility.allNotDoable && winnerPaper && (
        (() => {
          const w = feasibility.winner!;
          return (
        <Card className="border-emerald-500/40">
          <CardHeader>
            <CardTitle className="flex items-center gap-2 text-sm font-medium">
              <Trophy className="h-4 w-4 text-emerald-500" />
              Paper Paling Doable
            </CardTitle>
            <CardDescription className="text-emerald-600/80">
              {winnerPaper.title}
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-3">
            <div className="rounded-md border bg-muted/30 p-3 text-sm leading-relaxed">
              <MarkdownRenderer content={w.explanation} label="Kenapa paper ini?" />
            </div>
            <div className="rounded-md border bg-muted/30 p-3 text-sm leading-relaxed">
              <MarkdownRenderer content={w.approach} label="Pendekatan" />
            </div>
            <div className="rounded-md border bg-muted/30 p-3 text-sm leading-relaxed">
              <MarkdownRenderer content={w.tools} label="Tools & Framework" />
            </div>
            <div className="rounded-md border bg-muted/30 p-3 text-sm leading-relaxed">
              <MarkdownRenderer content={w.steps} label="Langkah-langkah" />
            </div>

            {/* Deep Research Analysis — ReAct chain untuk pemenang */}
            <div className="border-t pt-3">
              <p className="flex items-center gap-1.5 text-sm font-medium mb-3">
                <Lightbulb className="h-4 w-4 text-amber-500" />
                Rekomendasi Penelitian Lanjutan
              </p>
              <DeepResearchAnalyzer paper={winnerPaper} />

              <div className="mt-3 flex flex-wrap gap-2">
                <Button
                  size="sm"
                  variant="outline"
                  onClick={() => generateImplPlan(w.paperIndex)}
                  disabled={implPlanLoading}
                >
                  {implPlanLoading ? (
                    <Loader2 className="mr-1 h-3 w-3 animate-spin" />
                  ) : (
                    <FileCode2 className="mr-1 h-3 w-3" />
                  )}
                  {implPlanLoading ? "Generating..." : "Simple Implementation Plan"}
                </Button>
              </div>

              {implPlanError && (
                <Alert variant="destructive" className="mt-3">
                  <AlertTitle>Error</AlertTitle>
                  <AlertDescription>{implPlanError}</AlertDescription>
                </Alert>
              )}

              {implPlanResult && (
                <div className="mt-3 rounded-md border bg-muted/30 p-4">
                  <MarkdownRenderer content={implPlanResult} />
                </div>
              )}
            </div>
          </CardContent>
        </Card>
          );
        })()
      )}

      {/* Fallback raw text */}
      {result && !feasibility && !loading && (
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2 text-sm font-medium">
              <Sparkles className="h-4 w-4" />
              Feasibility Analysis Result
            </CardTitle>
          </CardHeader>
          <CardContent>
            <div className="rounded-md border bg-muted/30 p-4">
              <MarkdownRenderer content={result} />
            </div>
          </CardContent>
        </Card>
      )}
    </div>
  );
}
