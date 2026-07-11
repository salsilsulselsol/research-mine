import { fetchLatestPapers } from "@/lib/arxiv-paper";

export const runtime = "nodejs";

export async function GET(request: Request) {
  const { searchParams } = new URL(request.url);
  const category = searchParams.get("category") || "cs.CL";
  const count = Math.min(Math.max(parseInt(searchParams.get("count") || "7", 10), 1), 50);

  try {
    const papers = await fetchLatestPapers(category, count);
    return Response.json({ ok: true, papers, count: papers.length, category });
  } catch (e) {
    return Response.json(
      { ok: false, error: e instanceof Error ? e.message : "Failed to fetch papers" },
      { status: 502 },
    );
  }
}
