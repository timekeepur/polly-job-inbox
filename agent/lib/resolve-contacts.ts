import type { RoleFitScore, RolePage, RoleRecipient, RecipientChannel } from "./types"

const SKIP_MAIL_PATTERN = /(noreply|no-reply|unsubscribe|privacy|legal|bounce)/i
const DM_PATTERN = /\bDM\s+([A-Z][A-Za-z'-]+(?:\s+[A-Z][A-Za-z'-]+){0,2})\b/g
const VIA_PATTERN = /\bvia\s+([A-Z][A-Za-z'-]+(?:\s+[A-Z][A-Za-z'-]+){0,2})(?=,|\s|$)/g
const NAMED_CONTACT_PATTERN =
  /\b(?:reach out to|message|ping)\s+([A-Z][A-Za-z'-]+(?:\s+[A-Z][A-Za-z'-]+){0,2})\b/g
const X_HANDLE_PATTERN = /(?:https?:\/\/)?(?:www\.)?(?:x\.com|twitter\.com)\/([A-Za-z0-9_]{2,15})\b/gi
const LINKEDIN_PATTERN = /(?:https?:\/\/)?(?:www\.)?linkedin\.com\/in\/([A-Za-z0-9_-]+)/gi
const PROXIMITY_CHARS = 400

type Mention = {
  name: string | null
  handle: string | null
  channel: RecipientChannel
  index: number
}

function uniqueEmails(values: string[]): string[] {
  const seen = new Set<string>()
  const emails: string[] = []
  for (const value of values) {
    const email = value.trim().toLowerCase()
    if (!email.includes("@") || SKIP_MAIL_PATTERN.test(email) || seen.has(email)) continue
    seen.add(email)
    emails.push(email)
  }
  return emails
}

export function extractPublicEmails(text: string): string[] {
  const EMAIL_PATTERN = /\b[A-Z0-9._%+-]+@[A-Z0-9.-]+\.[A-Z]{2,}\b/gi
  return uniqueEmails([...text.matchAll(EMAIL_PATTERN)].map((match) => match[0] ?? ""))
}

function hostFromUrl(url: string): string | null {
  try {
    return new URL(url).hostname.replace(/^www\./i, "").toLowerCase()
  } catch {
    return null
  }
}

function emailDomain(email: string): string {
  return email.split("@")[1]?.replace(/^www\./i, "").toLowerCase() ?? ""
}

export function emailMatchesPageHost(email: string, pageUrl: string): boolean {
  const domain = emailDomain(email)
  const host = hostFromUrl(pageUrl)
  if (!domain || !host) return false
  return host === domain || host.endsWith(`.${domain}`) || domain.endsWith(`.${host}`)
}

function extractMentions(sourceText: string): Mention[] {
  const mentions: Mention[] = []

  for (const match of sourceText.matchAll(DM_PATTERN)) {
    const name = match[1]?.trim()
    if (!name) continue
    mentions.push({
      name,
      handle: null,
      channel: "x",
      index: match.index ?? 0,
    })
  }

  for (const match of sourceText.matchAll(VIA_PATTERN)) {
    const name = match[1]?.trim()
    if (!name) continue
    mentions.push({
      name,
      handle: null,
      channel: "title",
      index: match.index ?? 0,
    })
  }

  for (const match of sourceText.matchAll(NAMED_CONTACT_PATTERN)) {
    const name = match[1]?.trim()
    if (!name || name.includes("@")) continue
    mentions.push({
      name,
      handle: null,
      channel: "title",
      index: match.index ?? 0,
    })
  }

  for (const match of sourceText.matchAll(X_HANDLE_PATTERN)) {
    const handle = match[1]?.trim()
    if (!handle) continue
    mentions.push({
      name: null,
      handle: `@${handle}`,
      channel: "x",
      index: match.index ?? 0,
    })
  }

  for (const match of sourceText.matchAll(LINKEDIN_PATTERN)) {
    const handle = match[1]?.trim()
    if (!handle) continue
    mentions.push({
      name: null,
      handle,
      channel: "linkedin",
      index: match.index ?? 0,
    })
  }

  return mentions
}

function pagesForCompany(pages: RolePage[], company: string): RolePage[] {
  const key = company.toLowerCase()
  return pages.filter((page) => page.company.toLowerCase() === key)
}

function pagesForRole(pages: RolePage[], role: RoleFitScore): RolePage[] {
  const named = pagesForCompany(pages, role.company)
  if (named.length > 0) return named
  const roleHost = hostFromUrl(role.url)
  if (!roleHost) return []
  return pages.filter((page) => hostFromUrl(page.url) === roleHost)
}

function nearestCompany(sourceText: string, index: number, companies: string[]): string | null {
  const haystack = sourceText.toLowerCase()
  let best: { company: string; distance: number } | null = null
  for (const company of companies) {
    const needle = company.toLowerCase()
    if (!needle) continue
    let from = 0
    while (from < haystack.length) {
      const at = haystack.indexOf(needle, from)
      if (at < 0) break
      const distance = Math.abs(at - index)
      if (distance <= PROXIMITY_CHARS && (!best || distance < best.distance)) {
        best = { company, distance }
      }
      from = at + needle.length
    }
  }
  return best?.company ?? null
}

function emailsForRole(pages: RolePage[], role: RoleFitScore): string[] {
  return uniqueEmails(
    pagesForRole(pages, role).flatMap((page) =>
      (page.mailtoAddresses ?? []).filter((email) => emailMatchesPageHost(email, page.url)),
    ),
  )
}

function mentionForCompany(
  mentions: Mention[],
  sourceText: string,
  company: string,
  companies: string[],
): Mention | null {
  for (const mention of mentions) {
    const owner = nearestCompany(sourceText, mention.index, companies)
    if (owner?.toLowerCase() === company.toLowerCase()) return mention
  }
  return null
}

function pageOnlyRecipient(role: RoleFitScore): RoleRecipient {
  const label = role.hiringTitle ? `${role.hiringTitle} (page only)` : "careers page only"
  return {
    status: "page_only",
    channel: "title",
    email: null,
    name: role.hiringTitle,
    handle: null,
    label,
  }
}

function channelSuffix(channel: RecipientChannel, who: string): string {
  switch (channel) {
    case "email":
    case "title":
      return who
    case "x":
      return `${who} (on X)`
    case "linkedin":
      return `${who} (on LinkedIn)`
    default: {
      const _exhaustive: never = channel
      return _exhaustive
    }
  }
}

function mentionedRecipient(mention: Mention): RoleRecipient {
  const who = mention.name ?? mention.handle ?? "named contact"
  return {
    status: "mentioned",
    channel: mention.channel,
    email: null,
    name: mention.name,
    handle: mention.handle,
    label: channelSuffix(mention.channel, who),
  }
}

function foundRecipient(email: string, mention: Mention | null): RoleRecipient {
  return {
    status: "found",
    channel: "email",
    email,
    name: mention?.name ?? null,
    handle: mention?.handle ?? null,
    label: email,
  }
}

export function canSendRecipient(recipient: RoleRecipient): boolean {
  return recipient.status === "found" && Boolean(recipient.email)
}

export function recipientSummary(recipient: RoleRecipient): string {
  switch (recipient.status) {
    case "found":
      return recipient.email ?? recipient.label
    case "mentioned":
      return recipient.label
    case "page_only":
      return recipient.label
    default: {
      const _exhaustive: never = recipient.status
      return _exhaustive
    }
  }
}

export function resolveRoleContacts(input: {
  ranked: RoleFitScore[]
  pages: RolePage[]
  sourceText: string
}): RoleRecipient[] {
  const mentions = extractMentions(input.sourceText)
  const rankedCompanies = input.ranked.map((role) => role.company)
  const pageCompanies = input.pages.map((page) => page.company)
  const mentionCompanies = [...new Set([...rankedCompanies, ...pageCompanies])]
  return input.ranked.map((role) => {
    const email = emailsForRole(input.pages, role)[0] ?? null
    const mention = mentionForCompany(mentions, input.sourceText, role.company, mentionCompanies)
    if (email) return foundRecipient(email, mention)
    if (mention) return mentionedRecipient(mention)
    return pageOnlyRecipient(role)
  })
}
