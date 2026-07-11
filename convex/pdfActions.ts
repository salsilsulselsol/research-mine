"use node";

import { v } from "convex/values";
import { makeFunctionReference } from "convex/server";
import { internalAction, type ActionCtx } from "./_generated/server";
import type { Id } from "./_generated/dataModel";
import { extractPdfWithMinerU } from "../src/lib/pdf-extractor";

const actionArgs = { jobId: v.id("jobs") };

export const extractPdf = internalAction({
  args: actionArgs,
  handler: async (ctx, args) => {
    await startStage(ctx, args.jobId, "pdf_extract");
    try {
      const detail = await getJobDetail(ctx, args.jobId);
      const job = detail.job;
      await event(ctx, args.jobId, "pdf_extract", "info", "Starting MinerU PDF extraction.");
      const extraction = await extractPdfWithMinerU(job.arxivId, job.pdfUrl, job.absUrl);
      await ctx.runMutation(makeFunctionReference<"mutation">("jobs:saveExtractedManifest"), {
        jobId: args.jobId,
        manifest: extraction,
      });
      await completeStage(ctx, args.jobId, "pdf_extract", {
        title: extraction.title,
        supported: extraction.supported,
        supportKey: extraction.supportKey,
      });

      if (!extraction.supported) {
        await ctx.runMutation(makeFunctionReference<"mutation">("jobs:blockUnsupported"), {
          jobId: args.jobId,
          reason: "Extraction succeeded, but live reproduction is not mapped for this paper yet.",
        });
        return;
      }

      await event(
        ctx,
        args.jobId,
        "pdf_extract",
        "info",
        "Extraction succeeded; scheduling Adaption and baseline in parallel.",
      );
      await ctx.scheduler.runAfter(
        0,
        makeFunctionReference<"action">("jobActions:runAdaption"),
        { jobId: args.jobId },
      );
      await ctx.scheduler.runAfter(
        0,
        makeFunctionReference<"action">("jobActions:runBaseline"),
        { jobId: args.jobId },
      );
    } catch (error) {
      await failStage(ctx, args.jobId, "pdf_extract", error);
    }
  },
});

async function getJobDetail(ctx: ActionCtx, jobId: Id<"jobs">) {
  const detail = await ctx.runQuery(makeFunctionReference<"query">("jobs:getJobDetail"), {
    jobId,
  });
  if (!detail) {
    throw new Error("Job not found");
  }
  return detail as {
    job: {
      arxivId: string;
      absUrl: string;
      pdfUrl: string;
    };
    adaptedDataset?: { datasetId?: string } | null;
  };
}

async function startStage(ctx: ActionCtx, jobId: Id<"jobs">, stageKey: string) {
  await ctx.runMutation(makeFunctionReference<"mutation">("jobs:startStage"), {
    jobId,
    stageKey,
  });
}

async function completeStage(
  ctx: ActionCtx,
  jobId: Id<"jobs">,
  stageKey: string,
  output?: unknown,
) {
  await ctx.runMutation(makeFunctionReference<"mutation">("jobs:completeStage"), {
    jobId,
    stageKey,
    output,
  });
}

async function failStage(ctx: ActionCtx, jobId: Id<"jobs">, stageKey: string, error: unknown) {
  const message = error instanceof Error ? error.message : String(error);
  await ctx.runMutation(makeFunctionReference<"mutation">("jobs:failStage"), {
    jobId,
    stageKey,
    error: message,
    retryable: true,
  });
}

async function event(
  ctx: ActionCtx,
  jobId: Id<"jobs">,
  stageKey: string,
  level: "info" | "warn" | "error",
  message: string,
  payload?: unknown,
) {
  await ctx.runMutation(makeFunctionReference<"mutation">("jobs:addJobEvent"), {
    jobId,
    stageKey,
    level,
    message,
    payload,
  });
}
