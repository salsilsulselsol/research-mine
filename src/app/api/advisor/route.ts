import { askAdvisor, type AdvisorRequest } from "@/lib/ai-advisor";
import { getMissingEnv } from "@/lib/env";

export const runtime = "nodejs";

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

  if (!body.paperTitle || !body.paperAbstract) {
    return Response.json(
      { ok: false, error: "paperTitle and paperAbstract are required" },
      { status: 400 },
    );
  }

  if (!["experiment_suggestions", "gap_analysis", "article_ideas"].includes(body.analysisType)) {
    return Response.json(
      { ok: false, error: "analysisType must be experiment_suggestions, gap_analysis, or article_ideas" },
      { status: 400 },
    );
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
