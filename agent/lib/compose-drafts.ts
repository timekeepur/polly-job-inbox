import { pitchLine, portfolioUrlOverride, senderNameOverride } from "./config"
import { draftCopy, replyCopy } from "./copy"
import { applyLinkFor, mailDraftLink, roleTitleFromPage } from "./links"
import { resolveRoleContacts } from "./resolve-contacts"
import {
  MAX_DRAFTS,
  type CandidateProfile,
  type OutreachDraft,
  type RoleFitScore,
  type RoleNote,
  type RolePage,
  type RoleRecipient,
} from "./types"

/** Phrases recruiters read as template or AI-written. A note that uses one is dropped. */
const STOCK_PHRASES =
  /\b(hope this (?:email )?finds you|excited to apply|i came across|circle back|leverag|synerg|best-in-class|results-driven|paradigm shift|dynamic team player|passionate about|thrilled|delve)\b/i

const MAX_WHY_WORDS = 45
const MAX_CANDIDATE_TITLE_WORDS = 4
const MAX_ROLE_TITLE_WORDS = 8

function wordCount(text: string): number {
  return text.split(/\s+/).filter(Boolean).length
}

/** Plain punctuation only: no em or en dashes in anything a person reads. */
function plainDashes(text: string): string {
  return text.replace(/\s*—\s*/g, ", ").replace(/–/g, "-")
}

/**
 * The model's line about why a role stands out. Dropped when it is long, uses a stock phrase, or
 * carries an address or link: contacts and links come from the pages, never from the model.
 */
export function cleanWhyLine(text: string | undefined): string | null {
  if (!text) return null
  const line = plainDashes(text.replace(/\s+/g, " ").trim())
  if (!line) return null
  if (wordCount(line) > MAX_WHY_WORDS) return null
  if (STOCK_PHRASES.test(line)) return null
  if (/@|https?:\/\/|www\./i.test(line)) return null
  return /[.?!]$/.test(line) ? line : `${line}.`
}

function cleanTitle(text: string | null | undefined, maxWords: number): string | null {
  if (!text) return null
  const title = plainDashes(text.replace(/\s+/g, " ").trim()).replace(/[.,;:]+$/, "")
  if (!title || wordCount(title) > maxWords) return null
  if (!/^[\p{L}\p{N}&/+'(). -]+$/u.test(title)) return null
  return title
}

/** The 2 to 4 word title in "I'm Sam, a product design engineer." */
export function candidateTitleFor(profile: CandidateProfile, candidateTitle?: string): string | null {
  return (
    cleanTitle(candidateTitle, MAX_CANDIDATE_TITLE_WORDS) ??
    cleanTitle(profile.targetRole, MAX_CANDIDATE_TITLE_WORDS) ??
    cleanTitle(profile.resume.currentRole?.title, MAX_CANDIDATE_TITLE_WORDS)
  )
}

function urlKey(value: string): string {
  try {
    const url = new URL(value)
    return `${url.hostname.toLowerCase()}${url.pathname.replace(/\/+$/, "")}`
  } catch {
    return value.trim().toLowerCase()
  }
}

function looksLikePersonName(name: string): boolean {
  if (/\b(head|director|manager|vp|president|chief|team|recruit)/i.test(name)) return false
  return /^[A-Z][A-Za-z'-]+(?:\s+[A-Z][A-Za-z'-]+)*$/.test(name.trim())
}

function greetingLine(recipient: RoleRecipient): string {
  if (recipient.name && looksLikePersonName(recipient.name)) {
    const first = recipient.name.trim().split(/\s+/)[0]
    if (first) return draftCopy.greetingNamed(first)
  }
  return draftCopy.greetingDefault
}

export function composeDraftBody(input: {
  recipient: RoleRecipient
  senderName: string
  candidateTitle: string | null
  roleTitle: string | null
  company: string
  sourceLabel: string
  whyLine: string | null
  pitch: string | null
  portfolioUrl: string | null
  walletUrl: string | null
}): string {
  const firstName = input.senderName.trim().split(/\s+/)[0] || input.senderName
  const intro = input.candidateTitle
    ? draftCopy.introWithTitle(firstName, input.candidateTitle)
    : draftCopy.introNoTitle(firstName)
  const opening = [intro, draftCopy.sawRole(input.roleTitle, input.company, input.sourceLabel.trim()), input.pitch]
    .filter(Boolean)
    .join(" ")

  const links = [
    input.portfolioUrl ? draftCopy.portfolio(input.portfolioUrl) : null,
    input.walletUrl ? draftCopy.wallet(input.walletUrl) : null,
  ].filter((line): line is string => Boolean(line))
  const proof =
    links.length > 0
      ? [`${draftCopy.resumeAttached} ${draftCopy.moreWork}`, ...links].join("\n")
      : draftCopy.resumeAttached

  // With no why line, the draft keeps a marked blank, so the sender adds the personal sentence.
  const why = input.whyLine ?? draftCopy.personalize
  const paragraphs = [greetingLine(input.recipient), opening, why, proof, draftCopy.thanks, input.senderName]
  return plainDashes(paragraphs.filter((paragraph): paragraph is string => Boolean(paragraph)).join("\n\n"))
}

export function composeOutreachDrafts(input: {
  profile: CandidateProfile
  ranked: RoleFitScore[]
  sourceLabel: string
  pages: RolePage[]
  sourceText: string
  notes?: RoleNote[]
  candidateTitle?: string
  limit?: number
}): OutreachDraft[] {
  const ranked = input.ranked.slice(0, input.limit ?? MAX_DRAFTS)
  const recipients = resolveRoleContacts({ ranked, pages: input.pages, sourceText: input.sourceText })
  const notesByUrl = new Map((input.notes ?? []).map((note) => [urlKey(note.url), note]))
  const senderName = senderNameOverride() ?? input.profile.name
  const portfolioUrl = portfolioUrlOverride() ?? input.profile.portfolioUrl
  const candidateTitle = candidateTitleFor(input.profile, input.candidateTitle)
  const pitch = cleanWhyLine(pitchLine() ?? undefined)

  return ranked.map((role, index) => {
    const recipient: RoleRecipient = recipients[index] ?? {
      status: "page_only",
      channel: "title",
      email: null,
      name: role.hiringTitle,
      handle: null,
      label: role.hiringTitle ? `${role.hiringTitle} (page only)` : "careers page only",
    }
    const note = notesByUrl.get(urlKey(role.url))
    const roleTitle = cleanTitle(note?.roleTitle, MAX_ROLE_TITLE_WORDS) ?? roleTitleFromPage(role.title, role.company)
    const whyLine = cleanWhyLine(note?.whyLine)

    return {
      rank: index + 1,
      company: role.company,
      url: role.url,
      roleTitle,
      fitScore: role.fitScore,
      fitReason: whyLine ?? role.reasons[0] ?? replyCopy.fitFallback,
      subject: draftCopy.subject(roleTitle, role.company),
      hasBlank: whyLine === null,
      body: composeDraftBody({
        recipient,
        senderName,
        candidateTitle,
        roleTitle,
        company: role.company,
        sourceLabel: input.sourceLabel,
        whyLine,
        pitch,
        portfolioUrl,
        walletUrl: input.profile.wallet?.recruiterUrl ?? null,
      }),
      recipient,
    }
  })
}

function contactLine(recipient: RoleRecipient): string {
  if (recipient.status === "found" && recipient.email) return replyCopy.contactEmail(recipient.email)
  if (recipient.status === "mentioned") return replyCopy.contactNamed(recipient.label)
  return replyCopy.contactNone
}

function quote(text: string): string {
  return text
    .split("\n")
    .map((line) => (line ? `> ${line}` : ">"))
    .join("\n")
}

/** The short reply: what was picked, and nothing a model could get wrong by retyping it. */
export function formatSummary(input: { drafts: OutreachDraft[]; sourceLabel: string; ignoredCount: number }): string {
  if (input.drafts.length === 0) return [replyCopy.noMatch, replyCopy.noMatchNext].join("\n\n")
  const picks = input.drafts
    .map((draft) => replyCopy.rankedLine(draft.rank, draft.company, draft.roleTitle ?? draftCopy.roleFallback))
    .join("\n")
  const skipped = input.ignoredCount > 0 ? replyCopy.extraLinks(input.ignoredCount) : ""
  return [replyCopy.lead(input.drafts.length, input.sourceLabel.trim()), picks, skipped].filter(Boolean).join("\n\n")
}

/**
 * The whole reply email, as Markdown: each pick with its fit, where to apply, who to write to,
 * and the draft itself. Code builds every character of it, so a draft is never retyped by a model.
 */
export function formatReplyEmail(input: {
  drafts: OutreachDraft[]
  sourceLabel: string
  ignoredCount: number
  hasWallet: boolean
}): string {
  if (input.drafts.length === 0) return [replyCopy.noMatch, replyCopy.noMatchNext].join("\n\n")

  const blocks = input.drafts.map((draft) => {
    const apply = applyLinkFor(draft.url)
    const applyLabel = apply.kind === "posting" ? replyCopy.apply : replyCopy.careersPage
    const mailto = mailDraftLink({
      to: draft.recipient.status === "found" ? draft.recipient.email : null,
      subject: draft.subject,
      body: draft.body,
    })
    return [
      `## ${replyCopy.rankedLine(draft.rank, draft.company, draft.roleTitle ?? draftCopy.roleFallback)}`,
      `**${replyCopy.fit(draft.fitScore)}.** ${draft.fitReason}`,
      `${applyLabel}: ${apply.url}`,
      contactLine(draft.recipient),
      `[${replyCopy.openDraft}](${mailto})`,
      draft.hasBlank ? replyCopy.blankNote : "",
      quote(`${replyCopy.subjectLine(draft.subject)}\n\n${draft.body}`),
    ]
      .filter(Boolean)
      .join("\n\n")
  })

  const footer = [
    input.ignoredCount > 0 ? replyCopy.extraLinks(input.ignoredCount) : "",
    replyCopy.benchmark(input.hasWallet),
    input.hasWallet ? "" : replyCopy.walletInvite,
  ].filter(Boolean)

  return [
    replyCopy.lead(input.drafts.length, input.sourceLabel.trim()),
    replyCopy.howItWorks,
    ...blocks,
    "---",
    footer.join("\n\n"),
  ].join("\n\n")
}
