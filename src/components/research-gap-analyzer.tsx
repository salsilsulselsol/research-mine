"use client";

import { useState } from "react";
import {
  BookOpen,
  CheckCircle2,
  Cpu,
  FileCode2,
  GitFork,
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
/*  Types for structured feasibility output                           */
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
  winner: WinnerInfo;
};

/* ------------------------------------------------------------------ */
/*  Helpers                                                            */
/* ------------------------------------------------------------------ */

function parseFeasibilityJson(raw: string): FeasibilityResult | null {
  let json = raw;

  // Coba extract dari ```json ... ``` atau ``` ... ```
  const codeMatch = raw.match(/```(?:json)?\s*([\s\S]*?)```/);
  if (codeMatch) {
    json = codeMatch[1];
  }

  // Cari { pertama dan } terakhir
  const firstBrace = json.indexOf("{");
  const lastBrace = json.lastIndexOf("}");
  if (firstBrace !== -1 && lastBrace > firstBrace) {
    json = json.slice(firstBrace, lastBrace + 1);
  }

  // Coba parse langsung
  try {
    const parsed = JSON.parse(json);
    if (parsed.scores && Array.isArray(parsed.scores) && parsed.winner) {
      return parsed;
    }
  } catch {
    // cleanup: hapus smart quotes, trailing commas
    try {
      const cleaned = json
        .replace(/[\u201C\u201D]/g, '"')
        .replace(/[\u2018\u2019]/g, "'")
        .replace(/,\s*}/g, "}")
        .replace(/,\s*]/g, "]");
      const parsed = JSON.parse(cleaned);
      if (parsed.scores && Array.isArray(parsed.scores) && parsed.winner) {
        return parsed;
      }
    } catch {
      return null;
    }
  }
  return null;
}

function scoreColor(score: number): string {
  if (score >= 8) return "text-emerald-500";
  if (score >= 6) return "text-amber-500";
  return "text-red-500";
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

  async function analyze(type: string) {
    if (!paper) return;
    setLoading(type);
    setError(null);
    setResult(null);
    try {
      const response = await fetch("/api/advisor", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          paperTitle: paper.title,
          paperAbstract: paper.abstract,
          paperFullText: paper.fullText,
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
            variant="default"
            onClick={() => analyze("implementation_plan")}
            disabled={disabled || !paper || loading !== null}
          >
            {loading === "implementation_plan" ? (
              <Loader2 className="mr-1 h-3 w-3 animate-spin" />
            ) : (
              <FileCode2 className="mr-1 h-3 w-3" />
            )}
            {loading === "implementation_plan" ? "Generating..." : "Buat Implementation Plan"}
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
  const [feasibility, setFeasibility] = useState<FeasibilityResult | null>(
    null
  );
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  // Winner analysis state
  const [winnerAnalysis, setWinnerAnalysis] = useState<{
    content: string;
    type: string;
  } | null>(null);
  const [winnerAnalysisLoading, setWinnerAnalysisLoading] = useState<
    string | null
  >(null);
  const [winnerAnalysisError, setWinnerAnalysisError] =
    useState<string | null>(null);

  // Implementation plan state
  const [implPlanPaper, setImplPlanPaper] = useState<string | null>(null);
  const [implPlanResult, setImplPlanResult] = useState<string | null>(null);
  const [implPlanLoading, setImplPlanLoading] = useState(false);
  const [implPlanError, setImplPlanError] = useState<string | null>(null);

  async function analyzeFeasibility() {
    if (papers.length < 2) return;
    setLoading(true);
    setError(null);
    setResult(null);
    setFeasibility(null);
    setWinnerAnalysis(null);
    setWinnerAnalysisError(null);
    setImplPlanResult(null);
    setImplPlanError(null);
    try {
      const response = await fetch("/api/advisor", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          papers,
          analysisType: "feasibility",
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
      setResult(data.content);
      const parsed = parseFeasibilityJson(data.content);
      setFeasibility(parsed);
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : String(caught));
    } finally {
      setLoading(false);
    }
  }

  async function analyzeWinner(type: string) {
    if (!feasibility || !papers[feasibility.winner.paperIndex]) return;
    const paper = papers[feasibility.winner.paperIndex];
    setWinnerAnalysisLoading(type);
    setWinnerAnalysisError(null);
    setWinnerAnalysis(null);
    try {
      const response = await fetch("/api/advisor", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          paperTitle: paper.title,
          paperAbstract: paper.abstract,
          paperFullText: paper.fullText,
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
      setWinnerAnalysis({ content: data.content, type });
    } catch (caught) {
      setWinnerAnalysisError(
        caught instanceof Error ? caught.message : String(caught)
      );
    } finally {
      setWinnerAnalysisLoading(null);
    }
  }

  async function generateImplPlan(paperIndex: number) {
    const paper = papers[paperIndex];
    if (!paper) return;
    setImplPlanPaper(paper.title);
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
          analysisType: "implementation_plan",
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
      setImplPlanResult(data.content);
    } catch (caught) {
      setImplPlanError(
        caught instanceof Error ? caught.message : String(caught)
      );
    } finally {
      setImplPlanLoading(false);
    }
  }

  const sortedScores = feasibility
    ? [...feasibility.scores].sort((a, b) => b.score - a.score)
    : [];
  const winnerPaper =
    feasibility && papers[feasibility.winner.paperIndex]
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
              Skor 1-10: semakin tinggi, semakin mudah direproduksi
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-2">
            {sortedScores.map((s, i) => {
              const paper = papers[s.paperIndex];
              const isWinner = s.paperIndex === feasibility.winner.paperIndex;
              return (
                <div
                  key={s.paperIndex}
                  className={`flex items-start gap-3 rounded-lg border p-3 transition-colors ${
                    isWinner
                      ? "border-emerald-500/40 bg-emerald-500/5"
                      : "border-border"
                  }`}
                >
                  {/* Rank */}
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
                      {i === 0 ? (
                        <Trophy className="h-3.5 w-3.5" />
                      ) : (
                        i + 1
                      )}
                    </span>
                    {isWinner && (
                      <CheckCircle2 className="h-3 w-3 text-emerald-500" />
                    )}
                  </div>

                  {/* Content */}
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
                          s.score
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
                  </div>
                </div>
              );
            })}
          </CardContent>
        </Card>
      )}

      {/* Winner detail card */}
      {feasibility && winnerPaper && (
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
              <p className="font-medium mb-1">Kenapa paper ini?</p>
              <p className="text-muted-foreground">
                {feasibility.winner.explanation}
              </p>
            </div>

            <div className="rounded-md border bg-muted/30 p-3 text-sm leading-relaxed">
              <p className="font-medium mb-1">Pendekatan</p>
              <p className="text-muted-foreground">
                {feasibility.winner.approach}
              </p>
            </div>

            <div className="rounded-md border bg-muted/30 p-3 text-sm leading-relaxed">
              <p className="font-medium mb-1">Tools & Framework</p>
              <p className="text-muted-foreground">
                {feasibility.winner.tools}
              </p>
            </div>

            <div className="rounded-md border bg-muted/30 p-3 text-sm leading-relaxed">
              <p className="font-medium mb-1">Langkah-langkah</p>
              <p className="text-muted-foreground whitespace-pre-wrap">
                {feasibility.winner.steps}
              </p>
            </div>

            {/* Rekomendasi Penelitian — analisis lanjutan untuk paper pemenang */}
            <div className="border-t pt-3">
              <p className="flex items-center gap-1.5 text-sm font-medium mb-3">
                <Lightbulb className="h-4 w-4 text-amber-500" />
                Rekomendasi Penelitian Lanjutan
              </p>
              <div className="flex flex-wrap gap-2">
                <Button
                  size="sm"
                  variant="outline"
                  onClick={() => analyzeWinner("gap_analysis")}
                  disabled={winnerAnalysisLoading !== null}
                >
                  {winnerAnalysisLoading === "gap_analysis" ? (
                    <Loader2 className="mr-1 h-3 w-3 animate-spin" />
                  ) : null}
                  Gap Analysis
                </Button>
                <Button
                  size="sm"
                  variant="outline"
                  onClick={() => analyzeWinner("article_ideas")}
                  disabled={winnerAnalysisLoading !== null}
                >
                  {winnerAnalysisLoading === "article_ideas" ? (
                    <Loader2 className="mr-1 h-3 w-3 animate-spin" />
                  ) : null}
                  Ide Paper Baru
                </Button>
                <Button
                  size="sm"
                  variant="outline"
                  onClick={() => analyzeWinner("experiment_suggestions")}
                  disabled={winnerAnalysisLoading !== null}
                >
                  {winnerAnalysisLoading === "experiment_suggestions" ? (
                    <Loader2 className="mr-1 h-3 w-3 animate-spin" />
                  ) : null}
                  Saran Eksperimen
                </Button>
                <Button
                  size="sm"
                  variant="default"
                  onClick={() =>
                    generateImplPlan(feasibility.winner.paperIndex)
                  }
                  disabled={implPlanLoading}
                >
                  {implPlanLoading ? (
                    <Loader2 className="mr-1 h-3 w-3 animate-spin" />
                  ) : (
                    <FileCode2 className="mr-1 h-3 w-3" />
                  )}
                  {implPlanLoading
                    ? "Generating..."
                    : "Implementation Plan"}
                </Button>
              </div>

              {winnerAnalysisError && (
                <Alert variant="destructive" className="mt-3">
                  <AlertTitle>Error</AlertTitle>
                  <AlertDescription>{winnerAnalysisError}</AlertDescription>
                </Alert>
              )}

              {winnerAnalysisLoading ? (
                <div className="mt-3 flex items-center gap-2 text-sm text-muted-foreground">
                  <Loader2 className="h-3 w-3 animate-spin" />
                  Menganalisis...
                </div>
              ) : null}

              {winnerAnalysis ? (
                <div className="mt-3 rounded-md border bg-muted/30 p-4">
                  <MarkdownRenderer content={winnerAnalysis.content} />
                </div>
              ) : null}
            </div>
          </CardContent>
        </Card>
      )}

      {/* Implementation Plan Result */}
      {implPlanResult && (
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2 text-sm font-medium">
              <FileCode2 className="h-4 w-4 text-blue-500" />
              Implementation Plan
              {implPlanPaper && (
                <span className="text-xs font-normal text-muted-foreground truncate max-w-[300px]">
                  — {implPlanPaper}
                </span>
              )}
            </CardTitle>
          </CardHeader>
          <CardContent>
            <div className="rounded-md border bg-muted/30 p-4">
              <MarkdownRenderer content={implPlanResult} />
            </div>
          </CardContent>
        </Card>
      )}

      {implPlanError && (
        <Alert variant="destructive">
          <AlertTitle>Error</AlertTitle>
          <AlertDescription>{implPlanError}</AlertDescription>
        </Alert>
      )}

      {/* Fallback raw text if JSON parsing failed */}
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
