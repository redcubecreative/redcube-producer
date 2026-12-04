import "server-only";
import Anthropic from "@anthropic-ai/sdk";
import { betaZodOutputFormat } from "@anthropic-ai/sdk/helpers/beta/zod";
import { z } from "zod";
import { readFile } from "node:fs/promises";
import { db, aiRuns, type ContractTerms } from "@/db";

export const AI_MODEL = "claude-opus-5-5";
// USD per million tokens (Claude Opus 5.5): $4 input, $20 output.
const PRICE = { input: 4, output: 20 };

export const aiConfigured = () => Boolean(process.env.ANTHROPIC_API_KEY || process.env.ANTHROPIC_AUTH_TOKEN);

const TermsSchema = z.object({
  clientName: z.string().nullable(),
  deliverables: z.array(z.object({ name: z.string(), spec: z.string().nullable() })),
  includedRevisions: z.number().int().nullable(),
  shootDates: z.array(z.string()).describe("ISO dates YYYY-MM-DD"),
  dueDate: z.string().nullable().describe("Final delivery date, ISO YYYY-MM-DD"),
  totalPrice: z.string().nullable(),
  overnight: z.boolean().nullable().describe("True if the contract mentions overnight shoots, travel or lodging"),
  ndaRequired: z.boolean().nullable(),
  notes: z.string().nullable().describe("Other terms the production team must enforce, in 1-4 short sentences"),
});

async function logRun(opts: { companyId: string; projectId?: string; userId: string; purpose: string; usage: { input_tokens: number; output_tokens: number } }) {
  const cost = (opts.usage.input_tokens * PRICE.input + opts.usage.output_tokens * PRICE.output) / 1e6;
  await db.insert(aiRuns).values({
    companyId: opts.companyId, projectId: opts.projectId, userId: opts.userId, purpose: opts.purpose, model: AI_MODEL,
    inputTokens: opts.usage.input_tokens, outputTokens: opts.usage.output_tokens, costUsd: cost.toFixed(4),
  });
  return cost;
}

/** Reads a signed contract PDF and returns the terms the app enforces. Runs only on a button press. */
export async function extractContractTerms(filePath: string, ctx: { companyId: string; projectId: string; userId: string }): Promise<ContractTerms> {
  const client = new Anthropic();
  const pdf = (await readFile(filePath)).toString("base64");
  const response = await client.beta.messages.parse({
    model: AI_MODEL,
    max_tokens: 16000,
    betas: ["server-side-fallback-2026-07-01"],
    fallbacks: "default",
    output_config: { effort: "low", format: betaZodOutputFormat(TermsSchema) },
    system: "You read signed video production contracts for RedCube Creative, a video production company, and extract the terms its producer app enforces. Use null when a term is not stated. Do not guess dates.",
    messages: [{
      role: "user",
      content: [
        { type: "document", source: { type: "base64", media_type: "application/pdf", data: pdf } },
        { type: "text", text: "Extract the contract terms: client name, each deliverable (with any length/format spec), number of included client revision rounds, shoot dates, final delivery date, total price, whether overnight travel/lodging is involved, whether an NDA is required, and any other terms the team must follow." },
      ],
    }],
  });
  await logRun({ ...ctx, purpose: "contract_extraction", usage: response.usage });
  if (response.stop_reason === "refusal") throw new Error("Claude declined to read this contract.");
  const out = response.parsed_output;
  if (!out) throw new Error("Claude's answer could not be read. Please enter the terms by hand.");
  return {
    clientName: out.clientName ?? undefined,
    deliverables: out.deliverables.map((d) => ({ name: d.name, spec: d.spec ?? undefined })),
    includedRevisions: out.includedRevisions ?? undefined,
    shootDates: out.shootDates,
    dueDate: out.dueDate ?? undefined,
    totalPrice: out.totalPrice ?? undefined,
    overnight: out.overnight ?? undefined,
    ndaRequired: out.ndaRequired ?? undefined,
    notes: out.notes ?? undefined,
  };
}
