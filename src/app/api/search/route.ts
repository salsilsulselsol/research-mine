import { NextRequest, NextResponse } from "next/server";

export async function GET(request: NextRequest) {
  const query = request.nextUrl.searchParams.get("q");
  if (!query) {
    return NextResponse.json(
      { ok: false, error: 'Missing ?q= query parameter' },
      { status: 400 },
    );
  }

  const maxResults = Math.min(
    Number(request.nextUrl.searchParams.get("max") ?? "5"),
    20,
  );

  try {
    const url = `https://export.arxiv.org/api/query?search_query=all:${encodeURIComponent(query)}&sortBy=relevance&sortOrder=descending&max_results=${maxResults}`;
    const res = await fetch(url, {
      headers: { "User-Agent": "AdaptArxivLab/1.0" },
    });

    if (!res.ok) {
      return NextResponse.json(
        { ok: false, error: `arXiv API error: ${res.status}` },
        { status: 502 },
      );
    }

    const xml = await res.text();
    const entries = xml.split("<entry").slice(1);

    const papers = entries
      .map((entry) => {
        const get = (tag: string) => {
          const m = entry.match(
            new RegExp(`<${tag}>([\\s\\S]*?)<\\/${tag}>`, "i"),
          );
          return m?.[1]?.trim().replace(/\s+/g, " ") ?? "";
        };
        const id = get("id").replace(/.*arxiv\.org\/abs\//, "").replace(/v\d+$/, "");
        const title = get("title") || "";
        const authors = (() => {
          const names: string[] = [];
          const re = /<author>[\s\S]*?<name>([\s\S]*?)<\/name>[\s\S]*?<\/author>/gi;
          let m;
          while ((m = re.exec(entry)) !== null) names.push(m[1].trim());
          return names;
        })();
        return id && title ? { id, title, authors, absUrl: `https://arxiv.org/abs/${id}` } : null;
      })
      .filter(Boolean);

    return NextResponse.json({ ok: true, papers, query });
  } catch (e) {
    return NextResponse.json(
      { ok: false, error: String(e) },
      { status: 500 },
    );
  }
}
