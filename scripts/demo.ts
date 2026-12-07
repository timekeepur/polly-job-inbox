/**
 * Prints the reply email for the sample newsletter, with no model, no network and no accounts.
 * It runs the same scoring and the same email builder the agent uses.
 *
 *   npm run demo
 */
import { composeOutreachDrafts, formatReplyEmail } from "../agent/lib/compose-drafts"
import { extractRoleLinks } from "../agent/lib/extract-links"
import { fetchRolePages } from "../agent/lib/fetch-role-pages"
import { FIXTURE_CANDIDATE_TITLE, FIXTURE_NEWSLETTER, FIXTURE_NOTES } from "../agent/lib/fixtures"
import { detectNewsletter } from "../agent/lib/newsletters"
import { loadCandidateProfile } from "../agent/lib/profile"
import { scoreRoleFit } from "../agent/lib/score-role-fit"

const links = extractRoleLinks(FIXTURE_NEWSLETTER)
const pages = await fetchRolePages(links)
const loaded = await loadCandidateProfile()
if (!loaded.ok) throw new Error(loaded.message)

const ranked = scoreRoleFit(loaded.profile, pages)
const sourceLabel = detectNewsletter({ text: FIXTURE_NEWSLETTER })?.label ?? ""
const drafts = composeOutreachDrafts({
  profile: loaded.profile,
  ranked,
  sourceLabel,
  pages,
  sourceText: FIXTURE_NEWSLETTER,
  notes: FIXTURE_NOTES,
  candidateTitle: FIXTURE_CANDIDATE_TITLE,
})

console.log(formatReplyEmail({ drafts, sourceLabel, ignoredCount: 0, hasWallet: loaded.profile.wallet !== null }))
