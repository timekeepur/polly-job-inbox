import { defineTool } from "eve/tools"
import { z } from "zod"
import { composeOutreachDrafts, formatReplyEmail, formatSummary } from "../lib/compose-drafts"
import { scout } from "../lib/state"

const noteSchema = z.object({
  url: z.string().describe("The ranked role's url, unchanged."),
  roleTitle: z
    .string()
    .optional()
    .describe('The job title as the posting writes it, such as "Product Designer". Omit if the posting names none.'),
  whyLine: z
    .string()
    .optional()
    .describe(
      "One or two plain sentences, under 45 words, in first person. Name one specific thing from this posting and one real line from the resume that meets it. No links or emails.",
    ),
})

export default defineTool({
  description:
    "Step 4. Write the email draft for each ranked role and build the reply. Pass only your notes: one per role, matched by url. The roles, contacts and resume come from the earlier steps. Returns the reply text. A note that is long, uses a stock phrase, or carries a link is dropped.",
  label: { start: () => "Writing the drafts" },
  inputSchema: z.object({
    notes: z.array(noteSchema).describe("One note per ranked role."),
    candidateTitle: z
      .string()
      .optional()
      .describe('A 2 to 4 word job title for the person, from the resume, such as "Product Design Engineer".'),
    sourceLabel: z
      .string()
      .optional()
      .describe(
        'Where the roles were seen, phrased to read well after "in", such as "the Lenny\'s Newsletter email". Only used when step 1 returned no source.',
      ),
  }),
  async execute({ notes, candidateTitle, sourceLabel }) {
    const state = scout.get()
    if (!state.profile || state.ranked.length === 0) {
      return {
        ok: false as const,
        replyText: "Call rank_roles first.",
        emailMarkdown: null,
        drafts: [],
      }
    }

    const label = state.sourceLabel ?? sourceLabel?.trim() ?? ""
    const drafts = composeOutreachDrafts({
      profile: state.profile,
      ranked: state.ranked,
      sourceLabel: label,
      pages: state.pages,
      sourceText: state.sourceText,
      notes,
      candidateTitle,
    })

    return {
      ok: true as const,
      /** The short reply, shown where there is no email: the eve terminal and the HTTP API. */
      replyText: formatSummary({ drafts, sourceLabel: label, ignoredCount: state.ignoredCount }),
      /** The whole reply email. The email channel sends this instead of the model's text. */
      emailMarkdown: formatReplyEmail({
        drafts,
        sourceLabel: label,
        ignoredCount: state.ignoredCount,
        hasWallet: state.profile.wallet !== null,
      }),
      drafts,
    }
  },
  // The model sees only the short reply. It never retypes a draft, a link or an address.
  toModelOutput(output: { replyText: string }) {
    return { type: "text", value: output.replyText }
  },
})
