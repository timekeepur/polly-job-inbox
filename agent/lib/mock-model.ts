import { mockModel } from "eve/evals"
import { FIXTURE_CANDIDATE_TITLE, FIXTURE_NOTES } from "./fixtures"

/**
 * A scripted model for evals (POLLY_MOCK_MODEL=1). It calls the four tools in order and writes the
 * notes a live model would, so the whole pipeline runs with no model key and the same result
 * every time. The tools, the scoring and the email are the real ones.
 */

const STEPS = ["scan_forwarded_email", "load_candidate_profile", "rank_roles", "compose_outreach_drafts"] as const

function replyTextOf(output: unknown): string {
  if (typeof output === "string") return output
  if (output && typeof output === "object") {
    const record = output as { replyText?: unknown; message?: unknown; value?: unknown }
    if (typeof record.replyText === "string") return record.replyText
    if (typeof record.value === "string") return record.value
    if (typeof record.message === "string") return record.message
  }
  return "Done."
}

function hasError(output: unknown): output is { message?: string } {
  return Boolean(output && typeof output === "object" && "error" in output)
}

export const scriptedModel = mockModel(({ toolResults, userMessageCount }) => {
  // One scan per email: a second email in the same thread starts the steps again.
  const scans = toolResults.filter((result) => result.name === STEPS[0]).length
  if (scans < userMessageCount) return { toolCalls: [{ name: STEPS[0], input: {} }] }

  const lastScan = toolResults.findLastIndex((result) => result.name === STEPS[0])
  const done = new Map(toolResults.slice(Math.max(0, lastScan)).map((result) => [result.name, result]))

  for (const step of STEPS) {
    const result = done.get(step)
    if (result) {
      // A tool that could not go on says why. That sentence is the reply.
      if (result.isError || hasError(result.output)) return { text: replyTextOf(result.output) }
      continue
    }
    if (step === "compose_outreach_drafts") {
      return {
        toolCalls: [{ name: step, input: { notes: FIXTURE_NOTES, candidateTitle: FIXTURE_CANDIDATE_TITLE } }],
      }
    }
    return { toolCalls: [{ name: step, input: {} }] }
  }
  return { text: replyTextOf(done.get("compose_outreach_drafts")?.output) }
})
