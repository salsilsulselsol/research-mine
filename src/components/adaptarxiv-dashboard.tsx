"use client";

import { useState } from "react";
import { motion } from "framer-motion";
import {
  Bot,
  ExternalLink,
  FileText,
  Loader2,
  Sparkles,
} from "lucide-react";

import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Textarea } from "@/components/ui/textarea";
import { fetchArxivPaper, type ArxivPaper } from "@/lib/arxiv-paper";
import { ResearchGapAnalyzer } from "@/components/research-gap-analyzer";

export function AdaptArxivDashboard() {
  const [arxivUrl, setArxivUrl] = useState("");
  const [paper, setPaper] = useState<ArxivPaper | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [fullText, setFullText] = useState(false);

  async function handleFetch() {
    setLoading(true);
    setError(null);
    setPaper(null);
    try {
      const id = extractArxivId(arxivUrl);
      if (!id) {
        setError("Enter a valid arXiv URL (e.g. https://arxiv.org/abs/2009.05713)");
        return;
      }
      const result = fullText
        ? await fetchArxivPaperWithFullText(id)
        : await fetchArxivPaper(id);
      setPaper(result);
    } catch (e) {
      setError(e instanceof Error ? e.message : "Failed to fetch paper");
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="mx-auto flex max-w-7xl flex-col gap-8 px-5 py-12 md:px-8 md:py-14">
      <div className="flex flex-col gap-6 lg:flex-row lg:items-end lg:justify-between">
        <div className="max-w-3xl">
          <h1 className="c-heading-sm font-heading uppercase tracking-[0.12em] text-foreground">
            AdaptArxiv-Lab
          </h1>
          <p className="mt-2 c-body-md text-light-grey">
            Research gap analysis & paper idea generator.
            Drop an arXiv link and let AI analyze it.
          </p>
        </div>
      </div>

      <div className="flex flex-col gap-4 sm:flex-row">
        <div className="flex-1">
          <Input
            placeholder="https://arxiv.org/abs/2009.05713"
            value={arxivUrl}
            onChange={(e) => setArxivUrl(e.target.value)}
            onKeyDown={(e) => e.key === "Enter" && handleFetch()}
          />
        </div>
        <Button onClick={handleFetch} disabled={loading || !arxivUrl.trim()}>
          {loading ? <Loader2 className="size-4 animate-spin" /> : <FileText className="size-4" />}
          {loading ? "Fetching..." : "Fetch Paper"}
        </Button>
      </div>

      {error && (
        <Card className="border-red-500/30">
          <CardContent className="p-4 text-sm text-red-500">{error}</CardContent>
        </Card>
      )}

      {paper && (
        <>
          <Card>
            <CardHeader>
              <div className="flex items-start justify-between gap-4">
                <div>
                  <CardTitle className="c-heading-xs font-heading uppercase tracking-[0.12em] text-foreground">
                    {paper.title}
                  </CardTitle>
                  <CardDescription className="mt-1">
                    {paper.authors.join(", ")}
                  </CardDescription>
                </div>
                <a
                  href={paper.absUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="shrink-0"
                >
                  <Button variant="outline" size="sm">
                    <ExternalLink className="size-3" />
                    arXiv
                  </Button>
                </a>
              </div>
            </CardHeader>
            <CardContent>
              <p className="c-body-sm text-light-grey leading-relaxed">
                {paper.abstract}
              </p>
            </CardContent>
          </Card>

          <ResearchGapAnalyzer
            paper={{
              title: paper.title,
              abstract: fullText && paper.fullText ? paper.fullText : paper.abstract,
            }}
            disabled={false}
          />
        </>
      )}
    </div>
  );
}

function extractArxivId(input: string): string | null {
  const match = input.trim().match(/arxiv\.org\/(?:abs|pdf)\/(\d{4}\.\d{4,5})(?:v\d+)?/i);
  return match?.[1] ?? null;
}

async function fetchArxivPaperWithFullText(arxivId: string): Promise<ArxivPaper> {
  const { fetchArxivPaperWithFullText: fetchFull } = await import("@/lib/arxiv-paper");
  return fetchFull(arxivId);
}
