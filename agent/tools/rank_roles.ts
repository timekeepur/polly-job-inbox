import { defineTool } from "eve/tools"
import { z } from "zod"
import { replyCopy } from "../lib/copy"
import { resolveRoleContacts } from "../lib/resolve-contacts"
import { mergeRolePages, scoreRoleFit } from "../lib/score-role-fit"
import { scout } from "../lib/state"
import { MAX_DRAFTS } from "../lib/types"

const POSTING_CHARS = 1_500

export default defineTool({
  description:
    "Step 3. Score every role from step 1 against the profile from step 2 and rank them. Takes no input. Returns the top roles with their score, the reasons, and the text of each posting. Write your notes from that text.",
  label: { start: () => "Ranking the roles" },
  inputSchema: z.object({}),
  async execute() {
    const state = scout.get()
    if (state.pages.length === 0) {
      return { error: "scan_first" as const, message: "Call scan_forwarded_email first." }
    }
    if (!state.profile) {
      return { error: "profile_first" as const, message: "Call load_candidate_profile first." }
    }

    const ranked = scoreRoleFit(state.profile, state.pages)
    scout.update((current) => ({ ...current, ranked }))
    if (ranked.length === 0) {
      return { error: "no_match" as const, message: `${replyCopy.noMatch} ${replyCopy.noMatchNext}` }
    }

    const top = ranked.slice(0, MAX_DRAFTS)
    const contacts = resolveRoleContacts({ ranked: top, pages: state.pages, sourceText: state.sourceText })
    const merged = new Map(mergeRolePages(state.pages).map((page) => [page.url, page]))

    return {
      source: state.sourceLabel,
      roles: top.map((role, index) => ({
        rank: index + 1,
        company: role.company,
        url: role.url,
        pageTitle: role.title,
        fitScore: role.fitScore,
        reasons: role.reasons,
        contact: contacts[index]?.label ?? null,
        posting: merged.get(role.url)?.textExcerpt.slice(0, POSTING_CHARS) ?? "",
      })),
      notRanked: ranked.length - top.length,
    }
  },
})
