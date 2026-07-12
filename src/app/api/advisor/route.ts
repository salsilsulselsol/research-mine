import { askAdvisor, type AdvisorRequest } from "@/lib/ai-advisor";
import { getMissingEnv } from "@/lib/env";

export const runtime = "nodejs";

const VALID_TYPES = [
  "experiment_suggestions",
  "gap_analysis",
  "article_ideas",
  "feasibility",
  "implementation_plan",
  "self_critique",
];

export async function POST(request: Request) {
  const missing = getMissingEnv(["OPENROUTER_API_KEY", "NVIDIA_NIM_API_KEY"]);
  if (missing.length === 2) {
    return Response.json(
      { ok: false, error: "No AI Advisor API key configured. Set OPENROUTER_API_KEY or NVIDIA_NIM_API_KEY in .env.local" },
      { status: 400 },
    );
  }

  let body: AdvisorRequest;
  try {
    body = (await request.json()) as AdvisorRequest;
  } catch {
    return Response.json({ ok: false, error: "Invalid JSON body" }, { status: 400 });
  }

  if (!VALID_TYPES.includes(body.analysisType)) {
    return Response.json(
      { ok: false, error: `analysisType must be one of: ${VALID_TYPES.join(", ")}` },
      { status: 400 },
    );
  }

  if (body.analysisType === "feasibility") {
    if (!body.papers || !Array.isArray(body.papers) || body.papers.length < 2) {
      return Response.json(
        { ok: false, error: "feasibility analysis requires a 'papers' array with at least 2 papers" },
        { status: 400 },
      );
    }
  } else {
    if (!body.paperTitle || !body.paperAbstract) {
      return Response.json(
        { ok: false, error: "paperTitle and paperAbstract are required" },
        { status: 400 },
      );
    }
  }

  const result = await askAdvisor(body);

  if (result.error) {
    return Response.json({ ok: false, error: result.error }, { status: 502 });
  }

  return Response.json({
    ok: true,
    provider: result.provider,
    model: result.model,
    content: result.content,
  });
}
