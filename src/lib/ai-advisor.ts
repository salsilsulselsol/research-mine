export type AdvisorProvider = "openrouter" | "nim";

export type AnalysisType =
  | "experiment_suggestions"
  | "gap_analysis"
  | "article_ideas"
  | "feasibility"
  | "implementation_plan";

export type PaperInfo = {
  title: string;
  abstract: string;
  fullText?: string;
  technique?: string;
  baseline?: string;
  arxivUrl?: string;
};

export type AdvisorRequest = {
  model?: string;
  provider?: AdvisorProvider;
  paperTitle?: string;
  paperAbstract?: string;
  paperFullText?: string;
  paperArxivUrl?: string;
  papers?: PaperInfo[];
  technique?: string;
  baseline?: string;
  context?: string;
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
    + "For each paper, provide a feasibility score (1-10), a DETAILED reason (3-4 kalimat), "
    + "whether code is available, and whether the dataset is easily accessible.\n\n"
    + "Then recommend the single most doable paper with detailed explanation.\n\n"
    + "CRITICAL: You MUST respond with ONLY valid JSON. No other text, no markdown, no explanation outside the JSON. "
    + "Wrap the JSON in ```json ... ```. Use this exact schema:\n"
    + "```json\n"
    + "{\n"
    + "  \"scores\": [\n"
    + "    {\n"
    + "      \"paperIndex\": 0,\n"
    + "      \"score\": 0-10,\n"
    + "      \"reason\": \"Penjelasan detail 3-4 kalimat tentang kenapa paper ini mendapat skor tersebut...\",\n"
    + "      \"codeAvailable\": true,\n"
    + "      \"datasetAccessible\": true,\n"
    + "      \"computeNeeded\": \"Colab | Single GPU | Multi GPU | TPU\"\n"
    + "    }\n"
    + "  ],\n"
    + "  \"winner\": {\n"
    + "    \"paperIndex\": 0,\n"
    + "    \"explanation\": \"Penjelasan detail 4-5 kalimat kenapa paper ini paling doable...\",\n"
    + "    \"approach\": \"Penjelasan teknis pendekatan yang harus diambil...\",\n"
    + "    \"tools\": \"Daftar tools, framework, library yang dibutuhkan...\",\n"
    + "    \"steps\": \"Langkah-langkah detail dari awal sampai akhir...\"\n"
    + "  }\n"
    + "}\n"
    + "```\n"
    + "Respond in Bahasa Indonesia for all text fields.",
  implementation_plan:
    "You are an AI research reproduction specialist. Given a paper's details, "
    + "generate a detailed, step-by-step implementation plan to reproduce or extend "
    + "the paper using lightweight resources (Google Colab, single GPU, or simple Python scripts).\n\n"
    + "Cover these sections:\n"
    + "1. **Ringkasan** — What we're building and why it's feasible\n"
    + "2. **Setup** — Required libraries (pip install commands), dataset download links\n"
    + "3. **Persiapan Data** — How to load and preprocess the dataset\n"
    + "4. **Implementasi Model** — Key code structure, architecture diagram in text\n"
    + "5. **Training** — Training loop, hyperparameters, expected time\n"
    + "6. **Evaluasi** — How to measure results, metrics to track\n"
    + "7. **Hasil yang Diharapkan** — What numbers to expect based on the paper\n"
    + "8. **Langkah Selanjutnya** — How to extend beyond the paper\n\n"
    + "Include Colab-specific tips like mounting Google Drive, using GPU runtime, "
    + "and saving checkpoints. Respond in Bahasa Indonesia.",
};

const DEFAULT_MODELS: Record<AdvisorProvider, string> = {
  openrouter: "openrouter:free",
  nim: "meta/llama-3.1-8b-instruct",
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
    return callNim(DEFAULT_MODELS.nim, messages);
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
      max_tokens: 8192,
    }),
  });

  if (!response.ok) {
    // OpenRouter gagal → fallback ke NIM
    return callNim(DEFAULT_MODELS.nim, messages);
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
      max_tokens: 8192,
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

  const fullText = request.paperFullText
    ? `\n- **Full Text Excerpt**: ${request.paperFullText.slice(0, 8000)}`
    : "";

  const previousContext = request.context
    ? `\n\n## Context from Previous Analysis\n${request.context}`
    : "";

  const arxivLink = request.paperArxivUrl
    ? `\n- **arXiv**: ${request.paperArxivUrl}`
    : "";

  const basePrompt = `## Paper Details
- **Title**: ${request.paperTitle}
- **Abstract**: ${request.paperAbstract}${arxivLink}${fullText}${previousContext}
${request.technique ? `- **Technique**: ${request.technique}` : ""}
${request.baseline ? `- **Baseline**: ${request.baseline}` : ""}

## Request
${request.analysisType === "experiment_suggestions"
    ? "Suggest experiment configurations, model comparisons, and ablation studies for this paper."
    : request.analysisType === "gap_analysis"
    ? "Identify research gaps, limitations, and unanswered questions in this paper."
    : request.analysisType === "implementation_plan"
    ? "Generate a detailed step-by-step implementation plan to reproduce this paper using lightweight resources (Colab, single GPU, simple code). Include specific library versions, dataset links, and code structure.\n\n"
      + "Format output sebagai berikut:\n"
      + "## Berdasarkan Paper: [Judul Paper]\n"
      + "🔗 [Link arXiv]\n\n"
      + "### Ringkasan & Modifikasi yang Akan Dilakukan\n"
      + "[Penjelasan tentang apa yang paper ini lakukan, dan modifikasi/ubah yang akan kamu lakukan: misalnya ganti dataset, ubah arsitektur, tambah fitur baru, dll.]\n\n"
      + "### Detail Rencana Implementasi\n"
      + "[Langkah-langkah implementasi detail]\n\n"
      + "### Catatan\n"
      + "Rencana ini dapat diubah tergantung pertimbangan lanjutan, hasil eksperimen awal, atau ketersediaan resource."
    : "Identify research gaps, limitations, and unanswered questions in this paper."}

Respond in Bahasa Indonesia. Be specific and actionable.`;

  return basePrompt;
}

function buildFeasibilityPrompt(papers: PaperInfo[]): string {
  const paperList = papers
    .map(
      (p, i) => `## Paper ${i + 1}
- **Title**: ${p.title}
- **Abstract**: ${p.abstract}
${p.fullText ? `- **Full Text Excerpt**: ${p.fullText.slice(0, 4000)}` : ""}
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

CRITICAL: You MUST respond with ONLY valid JSON. No other text, no markdown, no explanation outside the JSON.
Wrap the JSON in \`\`\`json ... \`\`\`. Use this exact schema:
\`\`\`json
{
  "scores": [
    {
      "paperIndex": 0,
      "score": 0-10,
      "reason": "Penjelasan detail 3-4 kalimat tentang kenapa paper ini mendapat skor tersebut...",
      "codeAvailable": true,
      "datasetAccessible": true,
      "computeNeeded": "Colab | Single GPU | Multi GPU | TPU"
    }
  ],
  "winner": {
    "paperIndex": 0,
    "explanation": "Penjelasan detail 4-5 kalimat kenapa paper ini paling doable...",
    "approach": "Penjelasan teknis pendekatan yang harus diambil...",
    "tools": "Daftar tools, framework, library yang dibutuhkan...",
    "steps": "Langkah-langkah detail dari awal sampai akhir..."
  }
}
\`\`\`
Respond in Bahasa Indonesia for all text fields.`;
}
