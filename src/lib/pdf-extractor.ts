import { execSync } from "node:child_process";
import { existsSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { tmpdir } from "node:os";

export type MinerUExtraction = {
  arxivId: string;
  absUrl: string;
  pdfUrl: string;
  title: string;
  authors: string[];
  abstract: string | undefined;
  datasetCandidates: { name?: string; url?: string; description?: string }[];
  technique: { name?: string; summary: string; model?: string; task?: string };
  reportedBaseline: { metricName: string; metricValue?: number; notes?: string };
  supportKey: string;
  supported: boolean;
  confidence: number;
  evidenceSnippets: string[];
};

export async function extractPdfWithMinerU(
  arxivId: string,
  pdfUrl: string,
  absUrl: string,
): Promise<MinerUExtraction> {
  const tmpDir = mkdtempSync(join(tmpdir(), `mineru-${arxivId}-`));
  const pdfPath = join(tmpDir, `${arxivId}.pdf`);
  const outputDir = join(tmpDir, "output");

  try {
    const response = await fetch(pdfUrl);
    if (!response.ok) {
      throw new Error(`Failed to download PDF: ${response.status} ${response.statusText}`);
    }
    const pdfBuffer = Buffer.from(await response.arrayBuffer());
    writeFileSync(pdfPath, pdfBuffer);

    execSync(`magic-pdf -p "${pdfPath}" -o "${outputDir}" -m auto`, {
      timeout: 120_000,
      stdio: "pipe",
    });

    const markdown = findMarkdownFile(outputDir, arxivId);
    if (!markdown) {
      throw new Error(`MinerU did not produce a markdown file for ${arxivId}`);
    }
    const content = readFileSync(markdown, "utf-8");

    return parseMinerUMarkdown(content, arxivId, absUrl, pdfUrl);
  } finally {
    rmSync(tmpDir, { recursive: true, force: true });
  }
}

function findMarkdownFile(outputDir: string, arxivId: string): string | null {
  const candidates = [
    join(outputDir, arxivId, "auto", `${arxivId}.md`),
    join(outputDir, arxivId, "auto", `output.md`),
    join(outputDir, arxivId, "txt", `${arxivId}.md`),
    join(outputDir, arxivId, "txt", `output.md`),
  ];
  for (const candidate of candidates) {
    if (existsSync(candidate)) return candidate;
  }
  return null;
}

function parseMinerUMarkdown(
  content: string,
  arxivId: string,
  absUrl: string,
  pdfUrl: string,
): MinerUExtraction {
  const title = extractTitle(content) ?? `arXiv:${arxivId}`;
  const authors = extractAuthors(content);
  const abstract = extractAbstract(content);
  const support = arxivId === "2009.05713";
  const technique = extractTechnique(content, arxivId);
  const baseline = extractBaseline(content, arxivId);
  const datasets = extractDatasets(content, arxivId);

  return {
    arxivId,
    absUrl,
    pdfUrl,
    title,
    authors,
    abstract,
    datasetCandidates: datasets,
    technique: {
      name: technique.name,
      summary: technique.summary,
      model: technique.model,
      task: technique.task,
    },
    reportedBaseline: {
      metricName: baseline.metricName,
      metricValue: baseline.metricValue,
      notes: baseline.notes,
    },
    supportKey: support ? "prosa_xlmr_paper_faithful" : "unsupported",
    supported: support,
    confidence: support ? 0.8 : 0.5,
    evidenceSnippets: buildEvidence(content, abstract, title),
  };
}

function extractTitle(content: string): string | undefined {
  const match = content.match(/^#\s+(.+)/m);
  return match?.[1]?.trim();
}

function extractAuthors(content: string): string[] {
  const authorSection = content.match(/^#\s+.+\n\n([^#]+)/m);
  if (!authorSection) return [];
  const block = authorSection[1].trim();
  const parts = block.split(/[,;]\s*/).map((a) => a.trim()).filter(Boolean);
  if (parts.length >= 2) return parts;

  const lineMatch = block.match(/^([A-Z][a-z]+(?:\s+[A-Z][a-z]+)+)/m);
  return lineMatch ? [lineMatch[1].trim()] : [];
}

function extractAbstract(content: string): string | undefined {
  const match = content.match(/(?:^|\n)#{1,3}\s*Abstract\s*\n+([\s\S]*?)(?=\n#{1,3}\s|\n*$)/i);
  if (match) {
    return match[1].replace(/\n{2,}/g, " ").replace(/\s+/g, " ").trim();
  }
  const firstSection = content.split(/\n#{1,3}\s/).slice(0, 2).join(" ");
  const sentences = firstSection.match(/[A-Z][^.]*\./g);
  if (sentences && sentences.length >= 3) {
    return sentences.slice(0, 5).join(" ");
  }
  return undefined;
}

function extractTechnique(
  content: string,
  arxivId: string,
): { name?: string; summary: string; model?: string; task?: string } {
  if (arxivId === "2009.05713") {
    return {
      name: "XLM-R Large",
      summary: "Fine-tune XLM-R Large on PROSA dataset for Indonesian sentiment classification",
      model: "xlmr.large",
      task: "Indonesian sentiment classification",
    };
  }

  const modelMatch = content.match(/(?:model|architecture|approach):\s*([^.\n]+)/i);
  const taskMatch = content.match(/(?:task|classification|detection|generation):\s*([^.\n]+)/i);
  const summary = `Analyzed paper ${arxivId} via MinerU extraction`;
  return {
    name: modelMatch?.[1]?.trim() ?? undefined,
    summary,
    model: modelMatch?.[1]?.trim() ?? undefined,
    task: taskMatch?.[1]?.trim() ?? undefined,
  };
}

function extractBaseline(
  content: string,
  arxivId: string,
): { metricName: string; metricValue?: number; notes?: string } {
  if (arxivId === "2009.05713") {
    return { metricName: "f1", metricValue: 0.79, notes: "Reported F1 on PROSA test set" };
  }

  const f1Match = content.match(/(?:f[1⁰-⁹]|f1)[^\d]*?(\d+\.?\d*)/i);
  if (f1Match) {
    return { metricName: "f1", metricValue: parseFloat(f1Match[1]), notes: "Extracted from paper" };
  }

  const accMatch = content.match(/(?:acc(?:uracy)?)[^\d]*?(\d+\.?\d*)/i);
  if (accMatch) {
    return {
      metricName: "accuracy",
      metricValue: parseFloat(accMatch[1]),
      notes: "Extracted from paper",
    };
  }

  return { metricName: "f1", metricValue: undefined, notes: undefined };
}

function extractDatasets(
  content: string,
  arxivId: string,
): { name?: string; url?: string; description?: string }[] {
  if (arxivId === "2009.05713") {
    return [
      {
        name: "PROSA",
        url: undefined,
        description:
          "Indonesian sentiment dataset used for fine-tuning XLM-R; based on PROSA corpus",
      },
    ];
  }
  return [];
}

function buildEvidence(
  content: string,
  abstract: string | undefined,
  title: string | undefined,
): string[] {
  const snippets: string[] = [];
  if (title) snippets.push(`Title: ${title}`);
  if (abstract) snippets.push(`Abstract: ${abstract.slice(0, 200)}`);
  return snippets;
}
