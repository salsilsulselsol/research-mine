export type ArxivPaper = {
  arxivId: string;
  title: string;
  authors: string[];
  abstract: string;
  fullText?: string;
  pdfUrl: string;
  absUrl: string;
  published?: string;
  category?: string;
};

export async function fetchArxivPaper(arxivId: string): Promise<ArxivPaper> {
  const absUrl = `https://arxiv.org/abs/${arxivId}`;
  const pdfUrl = `https://arxiv.org/pdf/${arxivId}`;

  const meta = await fetchArxivMetadata(arxivId);

  return { arxivId, title: meta.title, authors: meta.authors, abstract: meta.abstract, pdfUrl, absUrl, published: meta.published, category: meta.category };
}

export async function fetchArxivPaperWithFullText(arxivId: string): Promise<ArxivPaper> {
  const paper = await fetchArxivPaper(arxivId);
  const fullText = await extractPdfText(paper.pdfUrl);
  return { ...paper, fullText };
}

export async function fetchLatestPapers(category: string, count: number = 7): Promise<ArxivPaper[]> {
  const url = `https://export.arxiv.org/api/query?search_query=cat:${category}&sortBy=submittedDate&sortOrder=descending&max_results=${count}`;
  const response = await fetch(url);
  if (!response.ok) {
    throw new Error(`arXiv API error: ${response.status}`);
  }
  const xml = await response.text();
  return parseFeed(xml);
}

async function fetchArxivMetadata(arxivId: string): Promise<{
  title: string;
  authors: string[];
  abstract: string;
  published?: string;
  category?: string;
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
  const published = extractXml(xml, "published");
  const category = extractCategory(xml);

  return { title, authors, abstract, published, category };
}

function parseFeed(xml: string): ArxivPaper[] {
  const entries = xml.split("<entry").slice(1);
  return entries
    .map((entry) => {
      const id = extractXml(entry, "id") || "";
      const arxivId = id.replace(/.*arxiv\.org\/abs\//, "").replace(/v\d+$/, "");
      const title = extractXml(entry, "title") || "";
      const abstract = extractXml(entry, "summary") || "";
      const authors = extractAuthors(entry);
      const published = extractXml(entry, "published");
      const category = extractCategory(entry);
      const pdfMatch = entry.match(/<link[^>]*title="pdf"[^>]*href="([^"]+)"/i);
      const pdfUrl = pdfMatch?.[1] || `https://arxiv.org/pdf/${arxivId}`;
      const absUrl = `https://arxiv.org/abs/${arxivId}`;
      return { arxivId, title, authors, abstract, pdfUrl, absUrl, published, category };
    })
    .filter((p) => p.title && p.arxivId && p.abstract.length > 50);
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

function extractCategory(xml: string): string | undefined {
  const primary = extractXml(xml, "arxiv:primary_category");
  if (primary) return primary;
  const cats = xml.match(/<category[^>]*term="([^"]+)"/i);
  return cats?.[1] || undefined;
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
