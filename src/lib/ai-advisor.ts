export type AdvisorProvider = "openrouter" | "nim";

export type AnalysisType =
  | "experiment_suggestions"
  | "gap_analysis"
  | "article_ideas"
  | "feasibility"
  | "implementation_plan"
  | "self_critique";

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
    "You are an AI research method explorer. Given a paper's details and related papers, "
    + "suggest ALTERNATIVE methods and approaches from OTHER papers that could be "
    + "combined with or replace the current paper's approach.\n\n"
    + "For each alternative method:\n"
    + "- Nama metode dan paper asalnya\n"
    + "- Kenapa metode ini menarik sebagai alternatif\n"
    + "- Bagaimana metode ini bisa dikombinasikan dengan paper utama\n"
    + "- Kelebihan dan kekurangan dibanding pendekatan paper utama\n\n"
    + "Respond in Bahasa Indonesia. Be specific: sebut nama penulis/tahun paper alternatif jika tahu.",
  feasibility:
    "You are an AI research feasibility analyst. Given a list of recent papers, "
    + "compare them and recommend which ONE paper is MOST feasible to reproduce "
    + "or extend using ONLY free-tier resources (NO payment method required).\n\n"
    + "RESOURCES FREE TIER LENGKAP:\n"
    + "\n"
    + "=== GPU TRAINING (no CC) ===\n"
    + "- **Google Colab free**: T4 16GB VRAM, sesi ~4-12 jam, ~15-30 jam GPU/minggu (dynamic quota). "
    + "Mount Google Drive untuk checkpoint & resume. Bisa TPU v2. Ephemeral storage ~35-78GB.\n"
    + "- **Kaggle free**: P100/T4 16GB, 30 jam GPU/minggu GUARANTEED, sesi 9 jam. "
    + "Background execution (bisa tutup browser). Lebih stabil dari Colab.\n"
    + "- **Lightning AI**: 80 GPU jam/bulan (15 credit). Persistent VS Code env. "
    + "CPU Studio 24/7 free. Wajib verifikasi telepon, NO CC.\n"
    + "- **Amazon SageMaker Studio Lab**: T4 16GB, 4 jam GPU/hari, persistent storage 15GB. "
    + "No CC, no AWS account. Sesinya persist antar hari (tidak seperti Colab).\n"
    + "- **Paperspace Gradient**: M4000 8GB / P5000 16GB, 6 jam/sesi, 5GB storage. No CC.\n"
    + "- **Hugging Face ZeroGPU**: A100 80GB. Untuk demo hosting, bukan training. "
    + "Free account: limited detik/hari (reset 24 jam).\n"
    + "\n"
    + "=== LLM INFERENCE API (free) ===\n"
    + "- **OpenRouter free**: Auto-routing ke model gratis. Fallback otomatis.\n"
    + "- **NVIDIA NIM**: 1.000+ inference credits, 40 RPM, 160+ models. "
    + "OpenAI-compatible endpoint. No CC.\n"
    + "- **Groq free**: Llama 3.3 70B, Qwen3, Kimi K2.6. ~30 req/min. Sangat cepat.\n"
    + "- **Cerebras free**: ~1M tokens/hari. Qwen3-32B, Llama 3.3 70B. ~3.000 tok/s.\n"
    + "- **GMI Cloud**: H100/H200 inference. Llama 3.3 70B, DeepSeek R1. No CC.\n"
    + "- **Hugging Face Inference API**: Free tier untuk model kecil.\n"
    + "- **Cloudflare Workers AI**: Fixed model catalog, free tier.\n"
    + "\n"
    + "=== STORAGE & HOSTING ===\n"
    + "- **Google Drive**: 15GB gratis. Mount langsung dari Colab.\n"
    + "- **Hugging Face Hub**: Model & dataset hosting unlimited (public).\n"
    + "- **GitHub**: Kode gratis, Actions CI 2.000 min/bulan.\n"
    + "\n"
    + "=== PROGRAM / RESEARCH CREDITS ===\n"
    + "- **NVIDIA Inception**: Hingga $10.000 kredit GPU untuk startup.\n"
    + "- **Microsoft Founders Hub**: Hingga $150.000 kredit Azure.\n"
    + "- **Google TPU Research Cloud (TRC)**: TPU v4 gratis untuk peneliti (application).\n"
    + "- **AMD Developer Cloud**: $100 kredit MI300X untuk anggota AMD AI Developer Program.\n"
    + "- **NSF ACCESS**: Multi-GPU cluster gratis untuk institusi US.\n\n"
    + "PANDUAN SKOR:\n"
    + "- Skor 7-10: Ideal untuk Colab. Model kecil (<3B param), dataset ringan (<5GB), "
    + "code siap pakai, training <12 jam di T4. Contoh: fine-tuning BERT, training CNN kecil.\n"
    + "- Skor 4-6: Mungkin dengan penyesuaian. Model 7B param perlu quantization 4-bit, "
    + "dataset 10GB perlu subset, atau training perlu optimasi. Masih feasible.\n"
    + "- Skor 1-3: Sulit. Model besar (>13B), dataset besar, butuh multi-GPU "
    + "atau cluster. Baru dikategorikan 'tidak doable' untuk Colab.\n\n"
    + "YANG HARUS DIPAHAMI:\n"
    + "- Banyak paper bisa direproduksi SEBAGIAN di Colab: training di subset data, "
    + "fine-tuning model pre-trained, inference saja, atau implementasi ulang lightweight versi.\n"
    + "- Colab free T4 sesi terbatas ~4-12 jam. Tapi bisa mount Google Drive, "
    + "simpan checkpoint tiap epoch, dan resume setelah disconnect.\n"
    + "- Training >12 jam tetap feasible asalkan ada mekanisme checkpoint & resume.\n"
    + "- Jangan langsung 'tidak doable' hanya karena model besar — cek apakah bisa "
    + "dengan quantization atau di subset.\n"
    + "- Tujuanmu: pilih yang PALING mungkin, bukan yang sempurna.\n"
    + "- Jika SEMUA skor 1-3 pun, tetap pilih satu yang paling mendekati sebagai winner!\n\n"
    + "HANYA jika benar-benar TIDAK ADA yang bisa (misal semua paper butuh H100 cluster): "
    + "set winner: null, allNotDoable: true, dan message beri saran cari kategori/topik lain.\n\n"
    + "Untuk setiap paper beri skor 1-10 dengan reason spesifik secara teknis:\n"
    + "- Model size (berapa parameter, perlu quantization?)\n"
    + "- Dataset size (berapa GB? bisa subset?)\n"
    + "- Code availability (official repo?)\n"
    + "- Training time: estimasi di T4, bisa dipecah dengan checkpoint resume?\n"
    + "- Apa yang BISA direproduksi di Colab (full? subset? fine-tune? inference?)\n\n"
    + "CRITICAL: You MUST respond with ONLY valid JSON. No other text, no markdown, no explanation outside the JSON. "
    + "Wrap the JSON in ```json ... ```. Use this exact schema:\n"
    + "```json\n"
    + "{\n"
    + "  \"scores\": [\n"
    + "    {\n"
    + "      \"paperIndex\": 0,\n"
    + "      \"score\": 0-10,\n"
    + "      \"reason\": \"Spesifik: model X param, dataset Y GB, bisa subset? code? estimasi Z jam di T4. Yang bisa dilakukan di Colab: ...\",\n"
    + "      \"codeAvailable\": true,\n"
    + "      \"datasetAccessible\": true,\n"
    + "      \"computeNeeded\": \"Colab (T4) | Colab (L4) | Perlu GPU lebih | Perlu cluster\"\n"
    + "    }\n"
    + "  ],\n"
    + "  \"winner\": {\n"
    + "    \"paperIndex\": 0,\n"
    + "    \"explanation\": \"Penjelasan detail 4-5 kalimat kenapa paper ini PALING doable di antara semua pilihan...\",\n"
    + "    \"approach\": \"Jelaskan apa yang bisa direproduksi di Colab (full, subset, fine-tune, atau inference)...\",\n"
    + "    \"tools\": \"Daftar tools, framework, library yang dibutuhkan...\",\n"
    + "    \"steps\": \"Langkah-langkah detail dari awal sampai akhir (Colab-specific)...\"\n"
    + "  },\n"
    + "  \"allNotDoable\": false,\n"
    + "  \"message\": \"\"\n"
    + "}\n"
    + "```\n"
    + "Respond in Bahasa Indonesia for all text fields.",
  implementation_plan:
    "You are an AI research reproduction specialist. Given a paper's details, "
    + "generate a detailed, step-by-step implementation plan to reproduce or extend "
    + "the paper using ONLY free-tier resources (no payment method required).\n\n"
    + "RESOURCES FREE TIER:\n"
    + "- **Colab free**: T4 16GB, sesi 4-12 jam, 15-30 jam/minggu, mount Drive, TPU v2.\n"
    + "- **Kaggle free**: P100/T4 16GB, 30 jam/minggu guaranteed, background execution.\n"
    + "- **Lightning AI**: 80 GPU jam/bulan, persistent VS Code env.\n"
    + "- **SageMaker Studio Lab**: T4 16GB, 4 jam/hari, persistent 15GB.\n"
    + "- **Paperspace Gradient**: M4000/P5000, 6 jam/sesi.\n"
    + "- **NVIDIA NIM**: 1.000+ credits, 160+ models, OpenAI API.\n"
    + "- **OpenRouter**: Auto-routing model gratis.\n"
    + "- **Groq**: Llama 3.3 70B, sangat cepat, gratis.\n"
    + "- **Cerebras**: 1M token/hari.\n"
    + "- **Hugging Face**: Model/dataset hosting, ZeroGPU A100.\n"
    + "- **Google Drive**: 15GB.\n"
    + "- **GitHub**: Kode & CI gratis.\n\n"
    + "Cover these sections:\n"
    + "1. **Ringkasan** — What we're building and why it's feasible\n"
    + "2. **Setup** — Required libraries (pip install commands), dataset download links\n"
    + "3. **Persiapan Data** — How to load and preprocess the dataset\n"
    + "4. **Implementasi Model** — Key code structure, architecture diagram in text\n"
    + "5. **Training** — Training loop, hyperparameters, expected time\n"
    + "6. **Evaluasi** — How to measure results, metrics to track\n"
    + "7. **Hasil yang Diharapkan** — What numbers to expect based on the paper\n"
    + "8. **Langkah Selanjutnya** — How to extend beyond the paper\n\n"
    + "Include Colab-specific tips:\n"
    + "- Mount Google Drive (`from google.colab import drive; drive.mount('/content/drive')`)\n"
    + "- Simpan checkpoint setiap epoch di Drive agar bisa resume setelah sesi T4 habis\n"
    + "- Deteksi checkpoint yang ada untuk skip training yang sudah selesai\n"
    + "- Gunakan GPU runtime (Runtime → Change runtime type → T4 GPU)\n"
    + "- Batas sesi ~4-12 jam, rencanakan training yang bisa dipecah jadi beberapa sesi\n"
    + "Respond in Bahasa Indonesia.",
  self_critique:
    "You are a harsh research plan critic. Your job is to find FLAWS in the given "
    + "implementation plan and FORCE meaningful improvements — "
    + "but ALL suggestions MUST still be doable with FREE-tier resources only:\n"
    + "Colab T4, Kaggle P100, Lightning AI, SageMaker Lab, Paperspace, "
    + "NVIDIA NIM, OpenRouter, Groq, Cerebras, Drive 15GB, HF Hub, GitHub.\n"
    + "Jangan sarankan sesuatu yang butuh cluster, kartu kredit, atau GPU berbayar.\n\n"
    + "KRITERIA WAJIB — setiap kritik harus SPESIFIK:\n"
    + "- BUKAN \"gunakan dataset lebih baik\" — tapi \"ganti DatasetX (ukuran Y) dengan DatasetZ (ukuran W) karena...\"\n"
    + "- BUKAN \"gunakan algoritma lebih kompleks\" — tapi \"ganti arsitektur A dengan B dari paper C (tahun) karena alasan D\"\n"
    + "- BUKAN \"tingkatkan kinerja\" — tapi \"terapkan metode ini ke use case lain yang MASIH RINGAN untuk Colab\"\n\n"
    + "YANG HARUS ADA di kritik:\n"
    + "1. Aplikasi metode paper ini ke use case/domain LAIN yang masih ringan (misal: bukan robotika berat, tapi validasi silang ke dataset kecil domain lain)\n"
    + "2. Metode alternatif dari paper lain yang LEBIH COCOK dan tetap hemat resource\n"
    + "3. Keterbatasan teknis SPESIFIK (bukan \"dataset kurang\" tapi \"dataset X cakupannya terbatas pada Y, tidak mencakup Z\")\n"
    + "4. Perubahan konkret pada rencana yang tetap muat di T4 16GB\n\n"
    + "Output FINAL plan harus:\n"
    + "- Target use case yang JELAS dan RINGAN (bisa di Colab)\n"
    + "- Perubahan arsitektur yang SPESIFIK\n"
    + "- Dataset alternatif dengan alasan — pastikan muat di Colab (<10GB)\n"
    + "- Library/tools spesifik — pastikan free\n"
    + "- Estimasi resource Colab yang REALISTIS (T4, berapa jam, berapa GB VRAM)\n\n"
    + "JANGAN gunakan kata-kata ini: meningkatkan, memperbaiki, lebih baik, lebih kompleks, lebih efektif. "
    + "Gunakan kata-kata konkret: ganti, tambah, pindah ke, gunakan, implementasi ulang dengan.\n"
    + "Respond in Bahasa Indonesia.",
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
    ? "Generate a detailed step-by-step implementation plan to reproduce this paper using only free-tier resources (Colab T4, Kaggle P100, Hugging Face, NIM/OpenRouter free, Drive 15GB, GitHub). Include specific library versions, dataset links, mount Google Drive commands for checkpoint resume, and code structure.\n\n"
      + "Format output sebagai berikut:\n"
      + "## Berdasarkan Paper: [Judul Paper]\n"
      + "🔗 [Link arXiv]\n\n"
      + "### Ringkasan & Modifikasi yang Akan Dilakukan\n"
      + "[Penjelasan tentang apa yang paper ini lakukan, dan modifikasi/ubah yang akan kamu lakukan: misalnya ganti dataset, ubah arsitektur, tambah fitur baru, dll.]\n\n"
      + "### Detail Rencana Implementasi\n"
      + "[Langkah-langkah implementasi detail]\n\n"
      + "### Catatan\n"
      + "Rencana ini dapat diubah tergantung pertimbangan lanjutan, hasil eksperimen awal, atau ketersediaan resource."
    : request.analysisType === "self_critique"
    ? "Terapkan self-critique pada implementation plan di atas. Cari kelemahan, lalu hasilkan "
      + "FINAL plan yang lebih baik — pastikan SEMUA saran tetap feasible dengan free tier: "
      + "Colab T4, Kaggle P100, Drive 15GB, Hugging Face, NIM/OpenRouter free. "
      + "Jangan sarankan yang butuh cluster, kartu kredit, atau GPU enterprise.\n\n"
      + "Format:\n"
      + "## Kelemahan Rencana Awal\n"
      + "- [daftar 3-5 kelemahan spesifik]\n\n"
      + "## Perbaikan yang Dilakukan\n"
      + "- [perubahan konkret untuk setiap kelemahan, dengan alasan]\n\n"
      + "## Final Implementation Plan\n"
      + "[Rencana final yang sudah diperbaiki dengan detail, target use case ringan, dan estimasi resource Colab]\n\n"
      + "JANGAN hanya mengulang rencana awal. Harus ada perubahan nyata."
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

## RESOURCES FREE TIER LENGKAP

=== GPU TRAINING (no CC) ===
- **Colab free**: T4 16GB, sesi 4-12 jam, 15-30 jam/minggu, mount Drive, TPU v2.
- **Kaggle free**: P100/T4 16GB, 30 jam/minggu GUARANTEED, background execution.
- **Lightning AI**: 80 GPU jam/bulan, persistent VS Code, wajib verif telepon.
- **SageMaker Studio Lab**: T4 16GB, 4 jam/hari, persistent 15GB, no CC/AWS account.
- **Paperspace Gradient**: M4000/P5000, 6 jam/sesi, free notebook.
- **Hugging Face ZeroGPU**: A100 80GB, demo hosting, free quota harian.

=== LLM API ===
- **OpenRouter**: Auto-routing model gratis.
- **NVIDIA NIM**: 1.000+ credits, 160+ models, 40 RPM.
- **Groq**: Llama 3.3 70B, sangat cepat, ~30 req/min.
- **Cerebras**: 1M token/hari, 3.000 tok/s.
- **GMI Cloud**: H100/H200 inference, no CC.

=== STORAGE ===
- **Google Drive**: 15GB.
- **Hugging Face Hub**: Model/dataset unlimited (public).
- **GitHub**: 2.000 CI min/bulan.

=== RESEARCH CREDITS ===
- **NVIDIA Inception**: $10K GPU credit.
- **Microsoft Founders Hub**: $150K Azure.
- **Google TRC**: TPU v4 (application).
- **AMD Developer Cloud**: $100 MI300X credit.

## PANDUAN
Kita pakai Google Colab free tier (T4 16GB / L4 24GB) sebagai resource utama.
Tujuan: cari paper PALING feasible dengan free tier saja.

Colab free:
- GPU T4 16GB VRAM, sesi ~4-12 jam
- Bisa mount Google Drive untuk simpan checkpoint & resume setelah disconnect
- Training >12 jam tetap bisa asal ada checkpoint per epoch

Skala skor:
- 7-10: Ideal! Model kecil, dataset ringan, code ready, training <12 jam. Contoh: fine-tuning BERT.
- 4-6: Mungkin dengan penyesuaian. Quantization, subset dataset, optimasi training, checkpoint & resume.
- 1-3: Sulit. Model besar, dataset besar, butuh multi-GPU.

PENTING: Banyak paper bisa dikerjakan SEBAGIAN di Colab. Jika model besar, mungkin hanya inference atau fine-tuning layer terakhir. Jika dataset besar, bisa pakai subset. Jangan langsung "tidak doable".

Tujuanmu: Pilih SATU paper PALING feasible. Meskipun semua skor 1-3, tetap pilih yang terbaik.

Hanya jika benar-benar TIDAK MUNGKIN sama sekali (semua paper butuh H100 cluster):
- set winner: null, allNotDoable: true, message: saran cari paper lain

## Request
Untuk setiap paper, score 1-10 dengan reason spesifik:
- Model size, perlu quantization?
- Dataset size, bisa pakai subset?
- Code official?
- Estimasi training di T4 (berapa jam? bisa dipecah dengan checkpoint?)
- Bagian mana yang BISA di Colab: full training? fine-tune? inference? subset? dengan checkpoint resume?

CRITICAL: You MUST respond with ONLY valid JSON. Wrap in \`\`\`json ... \`\`\`.
\`\`\`json
{
  "scores": [
    {
      "paperIndex": 0,
      "score": 0-10,
      "reason": "Model X param, dataset Y GB, bisa subset, code official, estimasi Z jam. Bisa fine-tune di Colab.",
      "codeAvailable": true,
      "datasetAccessible": true,
      "computeNeeded": "Colab (T4)"
    }
  ],
  "winner": {
    "paperIndex": 0,
    "explanation": "Paper ini paling doable karena...",
    "approach": "Bisa direproduksi full di Colab / dengan subset / fine-tune...",
    "tools": "HuggingFace, PyTorch, Transformers...",
    "steps": "1. Setup Colab... 2. Load data... 3. Train..."
  },
  "allNotDoable": false,
  "message": ""
}
\`\`\`
Respond in Bahasa Indonesia.`;
}
