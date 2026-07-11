"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import {
  Database,
  Download,
  ExternalLink,
  FileText,
  Layers,
  Loader2,
  Search,
  Trash2,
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

import {
  fetchArxivPaper,
  fetchArxivPaperWithFullText,
  type ArxivPaper,
} from "@/lib/arxiv-paper";
import {
  SinglePaperAnalyzer,
  MultiPaperAnalyzer,
} from "@/components/research-gap-analyzer";

const ARXIV_CATEGORIES = [
  { id: "cs.AI", label: "cs.AI — Artificial Intelligence" },
  { id: "cs.CL", label: "cs.CL — Computation & Language (NLP)" },
  { id: "cs.LG", label: "cs.LG — Machine Learning" },
  { id: "cs.CV", label: "cs.CV — Computer Vision" },
  { id: "cs.IR", label: "cs.IR — Information Retrieval" },
  { id: "cs.NE", label: "cs.NE — Neural & Evolutionary Computing" },
  { id: "stat.ML", label: "stat.ML — Machine Learning (Stats)" },
  { id: "cs.SE", label: "cs.SE — Software Engineering" },
];

const CACHE_KEY = "adaptarxiv_cache";
const CACHE_TTL = 1000 * 60 * 60; // 1 hour

type CacheData = {
  papers: ArxivPaper[];
  category: string;
  timestamp: number;
};

export function AdaptArxivDashboard() {
  const [arxivUrl, setArxivUrl] = useState("");
  const [category, setCategory] = useState("cs.CL");
  const [paperCount, setPaperCount] = useState(7);
  const [paper, setPaper] = useState<ArxivPaper | null>(null);
  const [papers, setPapers] = useState<ArxivPaper[]>([]);
  const [fetchLoading, setFetchLoading] = useState(false);
  const [batchLoading, setBatchLoading] = useState(false);
  const [pdfLoading, setPdfLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [showAbstract, setShowAbstract] = useState<string | null>(null);
  const [cacheInfo, setCacheInfo] = useState<string | null>(null);
  const initialized = useRef(false);

  /* Restore cache on mount */
  useEffect(() => {
    if (initialized.current) return;
    initialized.current = true;

    const params = new URLSearchParams(window.location.search);
    const urlParam = params.get("arxivUrl");
    if (urlParam) {
      setArxivUrl(urlParam);
      return;
    }

    try {
      const raw = localStorage.getItem(CACHE_KEY);
      if (raw) {
        const cache: CacheData = JSON.parse(raw);
        if (Date.now() - cache.timestamp < CACHE_TTL && cache.papers.length > 0) {
          setPapers(cache.papers);
          setCategory(cache.category);
          setCacheInfo(
            `Cache dari ${new Date(cache.timestamp).toLocaleTimeString("id-ID")}`
          );
        }
      }
    } catch {
      /* ignore corrupt cache */
    }
  }, []);

  /* Save to cache */
  const saveCache = useCallback((ps: ArxivPaper[], cat: string) => {
    const data: CacheData = { papers: ps, category: cat, timestamp: Date.now() };
    try {
      localStorage.setItem(CACHE_KEY, JSON.stringify(data));
    } catch {
      /* quota exceeded, ignore */
    }
  }, []);

  /* Clear cache */
  function clearCache() {
    localStorage.removeItem(CACHE_KEY);
    setPapers([]);
    setCacheInfo(null);
  }

  /* Fetch single paper */
  async function handleFetch() {
    setFetchLoading(true);
    setError(null);
    setPaper(null);
    try {
      const id = extractArxivId(arxivUrl);
      if (!id) {
        setError("Enter a valid arXiv URL (e.g. https://arxiv.org/abs/2009.05713)");
        return;
      }
      setPaper(await fetchArxivPaper(id));
    } catch (e) {
      setError(e instanceof Error ? e.message : "Failed to fetch paper");
    } finally {
      setFetchLoading(false);
    }
  }

  /* Fetch latest papers by category */
  async function handleFetchLatest() {
    setBatchLoading(true);
    setError(null);
    setPapers([]);
    setCacheInfo(null);
    try {
      const res = await fetch(
        `/api/arxiv/latest?category=${category}&count=${paperCount}`
      );
      const data = await res.json();
      if (!data.ok) throw new Error(data.error ?? "Failed to fetch");
      setPapers(data.papers);
      saveCache(data.papers, category);
    } catch (e) {
      setError(e instanceof Error ? e.message : "Failed to fetch latest papers");
    } finally {
      setBatchLoading(false);
    }
  }

  /* Download full text for all fetched papers */
  async function handleDownloadPdfs() {
    setPdfLoading(true);
    setError(null);
    const updated = [...papers];
    let progress = 0;
    for (let i = 0; i < updated.length; i++) {
      if (!updated[i].fullText) {
        try {
          const withText = await fetchArxivPaperWithFullText(updated[i].arxivId);
          updated[i] = withText;
        } catch {
          /* skip failed PDFs */
        }
      }
      progress++;
    }
    setPapers(updated);
    saveCache(updated, category);
    setPdfLoading(false);
  }

  return (
    <div className="mx-auto flex max-w-7xl flex-col gap-8 px-5 py-12 md:px-8 md:py-14">
      <div className="flex flex-col gap-6 lg:flex-row lg:items-end lg:justify-between">
        <div className="max-w-3xl">
          <h1 className="c-heading-sm font-heading uppercase tracking-[0.12em] text-foreground">
            AdaptArxiv-Lab
          </h1>
          <p className="mt-2 c-body-md text-light-grey">
            Cari paper terbaru dari arXiv, analisis celah penelitian, dan temukan
            paper mana yang paling mungkin dibuat.
          </p>
        </div>
      </div>

      {/* Cache info */}
      {cacheInfo && (
        <div className="flex items-center justify-between rounded-md border border-blue-500/20 bg-blue-500/5 px-4 py-2 text-xs text-blue-600">
          <span>
            <Database className="mr-1 inline h-3 w-3" />
            {cacheInfo} — {papers.length} paper tersimpan
          </span>
          <Button
            variant="ghost"
            size="sm"
            className="h-6 text-xs text-muted-foreground"
            onClick={clearCache}
          >
            <Trash2 className="mr-1 h-3 w-3" />
            Hapus cache
          </Button>
        </div>
      )}

      {/* Batch fetch */}
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2 text-sm font-medium">
            <Layers className="h-4 w-4" />
            Cari Paper Terbaru
          </CardTitle>
          <CardDescription>
            Ambil paper terbaru dari kategori arXiv. Mulai dari 7 paper, jika
            tidak ada yang doable naikkan jumlahnya sampai ketemu.
          </CardDescription>
        </CardHeader>
        <CardContent>
          <div className="flex flex-col gap-4 sm:flex-row sm:items-end">
            <div className="flex-1">
              <select
                value={category}
                onChange={(e) => setCategory(e.target.value)}
                className="flex h-10 w-full rounded-md border border-input bg-background px-3 py-2 text-sm ring-offset-background file:border-0 file:bg-transparent file:text-sm file:font-medium placeholder:text-muted-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 disabled:cursor-not-allowed disabled:opacity-50"
              >
                {ARXIV_CATEGORIES.map((cat) => (
                  <option key={cat.id} value={cat.id}>
                    {cat.label}
                  </option>
                ))}
              </select>
            </div>
            <div className="w-24">
              <Input
                type="number"
                min={1}
                max={20}
                value={paperCount}
                onChange={(e) => setPaperCount(Number(e.target.value))}
              />
            </div>
            <Button onClick={handleFetchLatest} disabled={batchLoading}>
              {batchLoading ? (
                <Loader2 className="size-4 animate-spin" />
              ) : (
                <Search className="size-4" />
              )}
              {batchLoading ? "Fetching..." : `Ambil ${paperCount} Paper`}
            </Button>
          </div>
        </CardContent>
      </Card>

      {/* Paper list */}
      {papers.length > 0 && (
        <>
          <div className="space-y-3">
            <div className="flex items-center justify-between">
              <p className="text-sm text-muted-foreground">
                {papers.length} paper ditemukan
                {papers.some((p) => p.fullText) && (
                  <span className="ml-1 text-emerald-500">
                    — {papers.filter((p) => p.fullText).length} dengan full text
                  </span>
                )}
              </p>
              <Button
                variant="outline"
                size="sm"
                onClick={handleDownloadPdfs}
                disabled={pdfLoading}
              >
                {pdfLoading ? (
                  <Loader2 className="mr-1 h-3 w-3 animate-spin" />
                ) : (
                  <Download className="mr-1 h-3 w-3" />
                )}
                {pdfLoading ? "Downloading PDFs..." : "Download Full Text (PDF)"}
              </Button>
            </div>

            {papers.map((p, i) => (
              <Card key={p.arxivId}>
                <CardHeader className="pb-3">
                  <div className="flex items-start justify-between gap-4">
                    <div className="flex items-start gap-3">
                      <span className="mt-0.5 flex size-6 shrink-0 items-center justify-center rounded-full bg-muted text-xs font-medium">
                        {i + 1}
                      </span>
                      <div>
                        <CardTitle className="c-heading-xs font-heading uppercase tracking-[0.12em] text-foreground">
                          {p.title}
                        </CardTitle>
                        <CardDescription className="mt-1">
                          {p.authors.slice(0, 3).join(", ")}
                          {p.authors.length > 3 ? ` et al.` : ""}
                          {p.published
                            ? ` — ${new Date(p.published).toLocaleDateString("id-ID")}`
                            : ""}
                          {p.fullText && (
                            <BadgeText className="ml-2 text-emerald-500">
                              PDF loaded
                            </BadgeText>
                          )}
                        </CardDescription>
                      </div>
                    </div>
                    <a
                      href={p.absUrl}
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
                  <p className="c-body-sm text-light-grey leading-relaxed line-clamp-3">
                    {p.abstract}
                  </p>
                  {p.abstract.length > 300 && (
                    <button
                      type="button"
                      className="mt-1 text-xs text-muted-foreground hover:underline"
                      onClick={() =>
                        setShowAbstract(
                          showAbstract === p.arxivId ? null : p.arxivId
                        )
                      }
                    >
                      {showAbstract === p.arxivId
                        ? "Sembunyikan"
                        : "Selengkapnya"}
                    </button>
                  )}
                  {showAbstract === p.arxivId && (
                    <p className="c-body-sm text-light-grey leading-relaxed mt-2">
                      {p.abstract}
                    </p>
                  )}
                </CardContent>
              </Card>
            ))}
          </div>

          <MultiPaperAnalyzer
            papers={papers.map((p) => ({
              title: p.title,
              abstract: p.abstract,
              fullText: p.fullText,
              arxivUrl: p.absUrl,
            }))}
            disabled={false}
          />
        </>
      )}

      <div className="relative">
        <div className="absolute inset-0 flex items-center">
          <span className="w-full border-t" />
        </div>
        <div className="relative flex justify-center text-xs uppercase">
          <span className="bg-background px-2 text-muted-foreground">
            Atau analisis paper individu
          </span>
        </div>
      </div>

      {/* Single paper fetch */}
      <div className="flex flex-col gap-4 sm:flex-row">
        <div className="flex-1">
          <Input
            placeholder="https://arxiv.org/abs/2009.05713"
            value={arxivUrl}
            onChange={(e) => setArxivUrl(e.target.value)}
            onKeyDown={(e) => e.key === "Enter" && handleFetch()}
          />
        </div>
        <Button onClick={handleFetch} disabled={fetchLoading || !arxivUrl.trim()}>
          {fetchLoading ? (
            <Loader2 className="size-4 animate-spin" />
          ) : (
            <FileText className="size-4" />
          )}
          {fetchLoading ? "Fetching..." : "Fetch Paper"}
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

          <SinglePaperAnalyzer
            paper={{
              title: paper.title,
              abstract: paper.abstract,
              arxivUrl: paper.absUrl,
            }}
            disabled={false}
          />
        </>
      )}
    </div>
  );
}

function BadgeText({ className, children }: { className?: string; children: React.ReactNode }) {
  return (
    <span className={`inline-flex items-center rounded-full px-1.5 py-0.5 text-[10px] font-medium ${className ?? ""}`}>
      {children}
    </span>
  );
}

function extractArxivId(input: string): string | null {
  const match = input
    .trim()
    .match(/arxiv\.org\/(?:abs|pdf)\/(\d{4}\.\d{4,5})(?:v\d+)?/i);
  return match?.[1] ?? null;
}
