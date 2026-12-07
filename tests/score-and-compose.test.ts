import assert from "node:assert/strict"
import { test } from "node:test"
import { cleanWhyLine, composeOutreachDrafts, formatReplyEmail, formatSummary } from "../agent/lib/compose-drafts"
import { withArticle } from "../agent/lib/copy"
import {
  FIXTURE_CANDIDATE_TITLE,
  FIXTURE_NEWSLETTER,
  FIXTURE_NOTES,
  FIXTURE_PAGES,
  FIXTURE_PROFILE,
} from "../agent/lib/fixtures"
import { applyLinkFor, mailDraftLink } from "../agent/lib/links"
import { mergeProfile } from "../agent/lib/profile"
import { walletProfileFromRecord } from "../agent/lib/prompthaus"
import { emailMatchesPageHost, resolveRoleContacts } from "../agent/lib/resolve-contacts"
import { toResumeProfile } from "../agent/lib/resume"
import { scoreRoleFit, titleMatch } from "../agent/lib/score-role-fit"

const ranked = scoreRoleFit(FIXTURE_PROFILE, FIXTURE_PAGES)

function compose() {
  return composeOutreachDrafts({
    profile: FIXTURE_PROFILE,
    ranked,
    sourceLabel: "the a16z Build newsletter",
    pages: FIXTURE_PAGES,
    sourceText: FIXTURE_NEWSLETTER,
    notes: FIXTURE_NOTES,
    candidateTitle: FIXTURE_CANDIDATE_TITLE,
  })
}

test("a full title match outranks a close one, and an unrelated role is left out", () => {
  assert.deepEqual(
    ranked.map((role) => role.company),
    ["Northwind", "Larkspur"],
  )
  assert.ok(ranked[0]!.fitScore > ranked[1]!.fitScore)
  assert.match(ranked[0]!.reasons[0]!, /^Matches your target role/)
  assert.match(ranked[1]!.reasons[0]!, /^Close to your target role/)
})

test("the same resume and posting always get the same score", () => {
  assert.deepEqual(scoreRoleFit(FIXTURE_PROFILE, FIXTURE_PAGES), ranked)
})

test("a title needs most of its words to match", () => {
  assert.equal(titleMatch("Product Design Engineer", "We need a product design engineer"), 1)
  assert.equal(titleMatch("Product Design Engineer", "Founding product designer to design our app"), 0.5)
  assert.equal(titleMatch("Product Design Engineer", "Payroll coordinator for a product company"), 0)
})

test("a draft is addressed only to an email the company's own page publishes", () => {
  const contacts = resolveRoleContacts({ ranked, pages: FIXTURE_PAGES, sourceText: FIXTURE_NEWSLETTER })
  assert.equal(contacts[0]!.email, "jobs@northwind.example")
  // A person named in the newsletter is a name to look up, never a guessed address.
  assert.equal(contacts[1]!.status, "mentioned")
  assert.equal(contacts[1]!.name, "Priya Raman")
  assert.equal(contacts[1]!.email, null)
  assert.equal(emailMatchesPageHost("agency@staffing.example", "https://quillon.example/jobs/1"), false)
})

test("a why line that is long, stock, or carries a link is dropped", () => {
  assert.equal(cleanWhyLine("I'm passionate about healthcare."), null)
  assert.equal(cleanWhyLine("Write to me at sam@example.com about the role."), null)
  assert.equal(cleanWhyLine("See https://example.com for my work."), null)
  assert.equal(cleanWhyLine(Array.from({ length: 50 }, () => "word").join(" ")), null)
  assert.equal(cleanWhyLine("I built the design system — and shipped it"), "I built the design system, and shipped it.")
})

test("each draft says who, where the role was seen, and why", () => {
  const drafts = compose()
  assert.equal(drafts.length, 2)
  assert.equal(drafts[0]!.subject, "Product Design Engineer at Northwind")
  assert.ok(
    drafts[0]!.body.includes(
      "I'm Sam, a product design engineer. I saw the Product Design Engineer role at Northwind in the a16z Build newsletter.",
    ),
  )
  assert.ok(drafts[0]!.body.includes("at Fieldnote I built and shipped the design system"))
  assert.ok(drafts[0]!.body.endsWith("Sam Rivera"))
  // The stock-phrase note was dropped, and the named contact is greeted by first name.
  assert.ok(!/passionate/.test(drafts[1]!.body))
  assert.ok(drafts[1]!.body.startsWith("Hi Priya,"))
  // In its place the draft keeps a marked blank, and only that draft is flagged.
  assert.ok(drafts[1]!.body.includes("[Add one sentence here about why this role fits you.]"))
  assert.deepEqual(drafts.map((draft) => draft.hasBlank), [false, true])
  // No wallet, so no wallet line.
  assert.ok(!/PromptHaus/.test(drafts[0]!.body))
})

test("the reply email holds each draft and a Mail link, with no dashes", () => {
  const drafts = compose()
  const email = formatReplyEmail({ drafts, sourceLabel: "the a16z Build newsletter", ignoredCount: 2, hasWallet: false })
  assert.ok(email.includes("## 1. Northwind: Product Design Engineer"))
  assert.ok(email.includes("[Open this draft in Mail](mailto:jobs@northwind.example?subject=Product%20Design%20Engineer"))
  assert.ok(email.includes("I skipped 2 more links"))
  assert.ok(!/[–—]/.test(email))
  const summary = formatSummary({ drafts, sourceLabel: "the a16z Build newsletter", ignoredCount: 0 })
  assert.ok(summary.startsWith("I picked 2 roles from the a16z Build newsletter"))
  assert.ok(!summary.includes("My resume is attached"))
})

test("a Mail link survives Markdown, and the apply link goes to the form", () => {
  const link = mailDraftLink({ to: null, subject: "Designer (contract)", body: "Hi there,\nSam" })
  assert.ok(!/[()\s]/.test(link))
  assert.equal(applyLinkFor("https://jobs.ashbyhq.com/northwind/123").url, "https://jobs.ashbyhq.com/northwind/123/application")
  assert.equal(applyLinkFor("https://northwind.example/careers").kind, "careers")
})

test("articles follow the sound of the title", () => {
  assert.equal(withArticle("AI Engineer"), "an AI engineer")
  assert.equal(withArticle("Product Design Engineer"), "a product design engineer")
  assert.equal(withArticle("UX Designer"), "a UX designer")
})

test("a parsed resume is trimmed, capped, and keeps only safe links", () => {
  const profile = toResumeProfile({
    name: " Sam Rivera ",
    headline: null,
    targetRole: null,
    currentRole: { title: "Product Design Engineer ", employer: "Fieldnote" },
    pastRoleTitles: ["A", "B", "C", "D", "E"],
    stem: "Product design",
    strengths: ["React", "React", "Figma"],
    outcomes: [],
    projects: [{ title: "Site", url: "http://localhost:3000", proof: "Built it" }],
    portfolioUrl: "samrivera.example",
  })
  assert.equal(profile.name, "Sam Rivera")
  assert.equal(profile.resume.pastRoleTitles.length, 4)
  assert.deepEqual(profile.resume.strengths, ["React", "Figma"])
  assert.equal(profile.projects[0]!.url, null)
  assert.equal(profile.portfolioUrl, "https://samrivera.example/")
})

test("a Skills Wallet adds verified evidence, and the resume still leads", () => {
  const wallet = walletProfileFromRecord({
    slug: "sam",
    displayName: "Sam R.",
    headline: "Design engineer",
    portfolioUrl: null,
    snapshot: { northStar: { destination: "Founding Product Designer" } },
    credentials: [{ category: "designSystems", tier: "pro", accuracy: 0.92 }],
    careerEvidence: {
      targetRole: { value: "Design Lead" },
      openToRoles: [{ value: "Founding Product Designer" }],
      roles: [
        { value: { title: "Designer", employer: "Old Co", startDate: "2019-01-01", endDate: "2021-01-01" } },
        { value: { title: "Design Engineer", employer: "New Co", startDate: "2021-02-01", endDate: null } },
      ],
    },
    projects: [],
  })
  assert.equal(wallet.wallet.recruiterUrl, "https://prompthausapp.com/u/sam?mode=recruiter&ref=email")
  assert.deepEqual(wallet.wallet.credentialLabels, ["designSystems pro 92%"])
  assert.equal(wallet.resume.currentRole?.employer, "New Co")

  const { wallet: _none, ...resumeOnly } = FIXTURE_PROFILE
  const merged = mergeProfile(
    { name: resumeOnly.name, headline: resumeOnly.headline, targetRole: resumeOnly.targetRole, resume: resumeOnly.resume, projects: resumeOnly.projects, portfolioUrl: resumeOnly.portfolioUrl },
    wallet,
  )!
  assert.equal(merged.name, "Sam Rivera")
  assert.equal(merged.targetRole, "Product Design Engineer")
  assert.equal(merged.wallet?.username, "sam")

  const withWallet = scoreRoleFit(merged, FIXTURE_PAGES)
  const larkspur = withWallet.find((role) => role.company === "Larkspur")!
  assert.ok(larkspur.reasons.some((reason) => reason.startsWith("Matches your PromptHaus goal")))
  const drafts = composeOutreachDrafts({
    profile: merged,
    ranked: withWallet,
    sourceLabel: "",
    pages: FIXTURE_PAGES,
    sourceText: FIXTURE_NEWSLETTER,
  })
  assert.ok(drafts[0]!.body.includes("Verified skills on PromptHaus: https://prompthausapp.com/u/sam?mode=recruiter&ref=email"))
})
