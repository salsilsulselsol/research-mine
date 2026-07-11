"use client";

import { useState } from "react";
import { Bot, Loader2, Sparkles } from "lucide-react";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";

export type PaperSummary = {
  title: string;
  abstract: string;
  technique?: string;
  baseline?: string;
};

export function ResearchGapAnalyzer({
  paper,
  disabled,
}: {
  paper: PaperSummary | null;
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
        </div>

        {error ? (
          <Alert variant="destructive">
            <AlertTitle>Error</AlertTitle>
            <AlertDescription>{error}</AlertDescription>
          </Alert>
        ) : null}

        {result ? (
          <div className="rounded-md border bg-muted/30 p-4 text-sm leading-relaxed whitespace-pre-wrap">
            {result.content}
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
