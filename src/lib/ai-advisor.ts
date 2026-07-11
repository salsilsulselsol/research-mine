export type AdvisorProvider = "openrouter" | "nim";

export type AnalysisType =
  | "experiment_suggestions"
  | "gap_analysis"
  | "article_ideas"
  | "feasibility";

export type PaperInfo = {
  title: string;
  abstract: string;
  technique?: string;
  baseline?: string;
};

export type AdvisorRequest = {
  model?: string;
  provider?: AdvisorProvider;
  paperTitle?: string;
  paperAbstract?: string;
  papers?: PaperInfo[];
  technique?: string;
  baseline?: string;
  analysisType: AnalysisType;
};

export type AdvisorResponse = {
  provider: AdvisorProvider;
  model: string;
  content: string;
  error?: string;
};

type ChatMessage = {
  role: "system" | "user" | "assistant";
  content: string;
};

const SYSTEM_PROMPTS: Record<AnalysisType, string> = {
  experiment_suggestions:
    "You are an AI research assistant specializing in NLP experiment design. "
    + "Given a paper's details, suggest concrete experiment configurations: "
    + "what models to compare, what datasets to use, what ablation studies to run. "
    + "Be specific and actionable. Respond in Bahasa Indonesia.",
  gap_analysis:
    "You are an AI research gap analyst. Given a paper's details, identify: "
    + "(1) limitations of the current approach, "
    + "(2) unanswered questions the paper leaves open, "
    + "(3) potential improvements or extensions. "
    + "Respond in Bahasa Indonesia.",
  article_ideas:
    "You are an AI research idea generator. Given a paper's details, suggest: "
    + "(1) follow-up research directions, "
    + "(2) potential journal article angles, "
    + "(3) comparative studies that would be novel. "
    + "Respond in Bahasa Indonesia.",
  feasibility:
    "You are an AI research feasibility analyst. Given a list of recent papers, "
    + "compare them and recommend which ONE paper is most feasible to reproduce "
    + "or extend using lightweight computing resources (e.g. Google Colab, single GPU, "
    + "or simple Python scripts). Consider:\n"
    + "- Computational requirements (model size, dataset size)\n"
    + "- Code/dataset availability\n"
    + "- Complexity of the approach\n"
    + "- How easy it is to prototype\n"
    + "- Whether it can be done with free/cheap resources\n\n"
    + "For each paper, give a quick feasibility score (1-10) and a brief reason. "
    + "Then recommend the single most doable paper and explain exactly how to approach it. "
    + "Respond in Bahasa Indonesia.",
};

const DEFAULT_MODELS: Record<AdvisorProvider, string> = {
  openrouter: "meta-llama/llama-3-8b-instruct",
  nim: "meta/llama-3-8b-instruct",
};

export async function askAdvisor(request: AdvisorRequest): Promise<AdvisorResponse> {
  const provider: AdvisorProvider = request.provider ?? "openrouter";
  const model = request.model ?? DEFAULT_MODELS[provider];

  const messages: ChatMessage[] = [
    { role: "system", content: SYSTEM_PROMPTS[request.analysisType] },
    {
      role: "user",
      content: buildUserPrompt(request),
    },
  ];

  if (provider === "openrouter") {
    return callOpenRouter(model, messages);
  }
  return callNim(model, messages);
}

async function callOpenRouter(model: string, messages: ChatMessage[]): Promise<AdvisorResponse> {
  const apiKey = process.env.OPENROUTER_API_KEY;
  if (!apiKey) {
    return callNim(model, messages);
  }

  const baseUrl = process.env.OPENROUTER_BASE_URL ?? "https://openrouter.ai/api/v1";
  const response = await fetch(`${baseUrl}/chat/completions`, {
    method: "POST",
    headers: {
      Authorization: `Bearer ${apiKey}`,
      "Content-Type": "application/json",
      "HTTP-Referer": "https://adaptarxiv-lab.vercel.app",
      "X-Title": "AdaptArxiv-Lab",
    },
    body: JSON.stringify({
      model,
      messages,
      temperature: 0.7,
      max_tokens: 4096,
    }),
  });

  if (!response.ok) {
    const text = await response.text();
    return {
      provider: "openrouter",
      model,
      content: "",
      error: `OpenRouter API error: ${response.status} ${text}`,
    };
  }

  const data = (await response.json()) as { choices?: { message?: { content?: string } }[] };
  const content = data.choices?.[0]?.message?.content ?? "";
  return { provider: "openrouter", model, content };
}

async function callNim(model: string, messages: ChatMessage[]): Promise<AdvisorResponse> {
  const apiKey = process.env.NVIDIA_NIM_API_KEY;
  if (!apiKey) {
    return {
      provider: "nim",
      model,
      content: "",
      error: "No API key configured. Set OPENROUTER_API_KEY or NVIDIA_NIM_API_KEY in .env.local",
    };
  }

  const baseUrl = process.env.NVIDIA_NIM_BASE_URL ?? "https://integrate.api.nvidia.com/v1";
  const response = await fetch(`${baseUrl}/chat/completions`, {
    method: "POST",
    headers: {
      Authorization: `Bearer ${apiKey}`,
      "Content-Type": "application/json",
    },
    body: JSON.stringify({
      model,
      messages,
      temperature: 0.7,
      max_tokens: 4096,
    }),
  });

  if (!response.ok) {
    const text = await response.text();
    return {
      provider: "nim",
      model,
      content: "",
      error: `NIM API error: ${response.status} ${text}`,
    };
  }

  const data = (await response.json()) as { choices?: { message?: { content?: string } }[] };
  const content = data.choices?.[0]?.message?.content ?? "";
  return { provider: "nim", model, content };
}

function buildUserPrompt(request: AdvisorRequest): string {
  if (request.analysisType === "feasibility" && request.papers && request.papers.length > 0) {
    return buildFeasibilityPrompt(request.papers);
  }

  return `## Paper Details
- **Title**: ${request.paperTitle}
- **Abstract**: ${request.paperAbstract}
${request.technique ? `- **Technique**: ${request.technique}` : ""}
${request.baseline ? `- **Baseline**: ${request.baseline}` : ""}

## Request
${request.analysisType === "experiment_suggestions"
    ? "Suggest experiment configurations, model comparisons, and ablation studies for this paper."
    : "Identify research gaps, limitations, and unanswered questions in this paper."}

Respond in Bahasa Indonesia. Be specific and actionable.`;
}

function buildFeasibilityPrompt(papers: PaperInfo[]): string {
  const paperList = papers
    .map(
      (p, i) => `## Paper ${i + 1}
- **Title**: ${p.title}
- **Abstract**: ${p.abstract}
${p.technique ? `- **Technique**: ${p.technique}` : ""}
${p.baseline ? `- **Baseline**: ${p.baseline}` : ""}`,
    )
    .join("\n\n");

  return `${paperList}

## Request
Compare all the papers above. For each paper, give a feasibility score (1-10) considering:
- How easy it is to reproduce with lightweight resources (Colab, single GPU, simple code)
- Code/dataset availability
- Computational requirements
- Complexity of the approach

Then recommend the ONE most doable paper and explain exactly:
- What approach to take
- What tools/frameworks to use
- What datasets are needed
- How to get started step by step

Respond in Bahasa Indonesia. Be specific and actionable.`;
}
