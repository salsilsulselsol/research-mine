export type ArxivPaper = {
  arxivId: string;
  title: string;
  authors: string[];
  abstract: string;
  fullText?: string;
  pdfUrl: string;
  absUrl: string;
};

export async function fetchArxivPaper(arxivId: string): Promise<ArxivPaper> {
  const absUrl = `https://arxiv.org/abs/${arxivId}`;
  const pdfUrl = `https://arxiv.org/pdf/${arxivId}`;

  const { title, authors, abstract } = await fetchArxivMetadata(arxivId);

  return { arxivId, title, authors, abstract, pdfUrl, absUrl };
}

export async function fetchArxivPaperWithFullText(arxivId: string): Promise<ArxivPaper> {
  const paper = await fetchArxivPaper(arxivId);
  const fullText = await extractPdfText(paper.pdfUrl);
  return { ...paper, fullText };
}

async function fetchArxivMetadata(arxivId: string): Promise<{
  title: string;
  authors: string[];
  abstract: string;
}> {
  const url = `https://export.arxiv.org/api/query?id_list=${arxivId}&max_results=1`;
  const response = await fetch(url);
  if (!response.ok) {
    throw new Error(`arXiv API error: ${response.status}`);
  }

  const xml = await response.text();
  const title = extractXml(xml, "title") || `arXiv:${arxivId}`;
  const abstract = extractXml(xml, "summary") || "";
  const authors = extractAuthors(xml);

  return { title, authors, abstract };
}

async function extractPdfText(pdfUrl: string): Promise<string | undefined> {
  try {
    const { PDFParse } = await import("pdf-parse");
    const response = await fetch(pdfUrl);
    if (!response.ok) return undefined;
    const buffer = new Uint8Array(await response.arrayBuffer());
    const pdf = new PDFParse({ data: buffer });
    const result = await pdf.getText();
    return result.text;
  } catch {
    return undefined;
  }
}

function extractXml(xml: string, tag: string): string | undefined {
  const match = xml.match(new RegExp(`<${tag}>([\\s\\S]*?)<\\/${tag}>`, "i"));
  return match?.[1]?.trim().replace(/\s+/g, " ");
}

function extractAuthors(xml: string): string[] {
  const authorRegex = /<author>[\s\S]*?<name>([\s\S]*?)<\/name>[\s\S]*?<\/author>/gi;
  const authors: string[] = [];
  let match;
  while ((match = authorRegex.exec(xml)) !== null) {
    authors.push(match[1].trim());
  }
  return authors;
}
