import { safePublicUrl } from "./safe-url"
import { MAX_COMPANIES, type PagePurpose, type RoleLink } from "./types"

const URL_PATTERN = /https?:\/\/[^\s<>"')\]]+/gi

const SKIP_HOST_PATTERN =
  /(unsubscribe|tracking|doubleclick|google-analytics|facebook\.com|sentry\.io|w3\.org|schema\.org|gravatar|twimg|gstatic|googleusercontent|fonts\.googleapis|apple\.com\/app|play\.google\.com)/i

const SKIP_PATH_PATTERN = /(\/unsubscribe|\/optout|\/opt-out|\/pixel|\/open\.gif|\/preferences|\/privacy|\/terms)/i

/** Social links name a person to contact, not a role to fetch. resolve-contacts.ts reads them. */
const SOCIAL_HOST_PATTERN = /(^|\.)(x\.com|twitter\.com|linkedin\.com|instagram\.com|youtube\.com|youtu\.be|tiktok\.com)$/i

/** Job boards put the company in the path or the subdomain, not the domain. */
const BOARD_PATH_HOSTS = /^(jobs\.ashbyhq\.com|jobs\.lever\.co|boards\.greenhouse\.io|job-boards\.greenhouse\.io|apply\.workable\.com|jobs\.smartrecruiters\.com)$/i
const BOARD_SUBDOMAIN_HOSTS = /\.(breezy\.hr|bamboohr\.com|recruitee\.com|teamtailor\.com|workable\.com|pinpointhq\.com)$/i

function titleCase(stem: string): string {
  return stem
    .split(/[-_]/)
    .filter(Boolean)
    .map((part) => part.charAt(0).toUpperCase() + part.slice(1))
    .join(" ")
}

export function isJobBoardHost(hostname: string): boolean {
  return BOARD_PATH_HOSTS.test(hostname) || BOARD_SUBDOMAIN_HOSTS.test(hostname)
}

/** "Northwind" from northwind.com, jobs.ashbyhq.com/northwind/123 or northwind.breezy.hr. */
export function companyFromUrl(url: string): string {
  let parsed: URL
  try {
    parsed = new URL(url)
  } catch {
    return url
  }
  const host = parsed.hostname.toLowerCase().replace(/^www\./, "")

  if (BOARD_PATH_HOSTS.test(host)) {
    const first = parsed.pathname.split("/").filter(Boolean)[0]
    if (first) return titleCase(decodeURIComponent(first))
  }
  if (BOARD_SUBDOMAIN_HOSTS.test(host)) {
    return titleCase(host.split(".")[0] ?? host)
  }

  const parts = host.split(".")
  // careers.northwind.com and jobs.northwind.com are still Northwind.
  const withoutPrefix = parts.length >= 3 && /^(careers?|jobs?|join|apply|work|www\d?)$/.test(parts[0]!) ? parts.slice(1) : parts
  const stem =
    withoutPrefix.length >= 3 && withoutPrefix[withoutPrefix.length - 2] === "co"
      ? withoutPrefix[withoutPrefix.length - 3]
      : withoutPrefix[0]
  return stem ? titleCase(stem) : host
}

export function purposeFromUrl(url: string): PagePurpose {
  const lower = url.toLowerCase()
  if (/(career|jobs?|hiring|positions?|openings?|ashbyhq|lever\.co|greenhouse|workable)/.test(lower)) return "careers"
  if (/(docs?|documentation|developers?)/.test(lower)) return "docs"
  if (/(about|company|mission)/.test(lower)) return "about"
  if (/(product|platform|solutions?)/.test(lower)) return "product"
  return "other"
}

function snippetAround(text: string, url: string): string {
  const index = text.indexOf(url)
  if (index < 0) return url
  const start = Math.max(0, index - 160)
  const end = Math.min(text.length, index + url.length + 80)
  return text.slice(start, end).replace(/\s+/g, " ").trim()
}

function stripTrailingPunctuation(url: string): string {
  return url.replace(/[.,;:!?)>*_]+$/, "")
}

/**
 * The links in a forwarded email that could be a role: one per page, careers links first. Returns
 * every candidate up to `limit`, so the caller can report how many it left out.
 */
export function extractRoleLinks(text: string, limit: number = MAX_COMPANIES): RoleLink[] {
  const seen = new Set<string>()
  const links: RoleLink[] = []

  for (const match of text.matchAll(URL_PATTERN)) {
    const raw = stripTrailingPunctuation(match[0] ?? "")
    const normalized = safePublicUrl(raw.replace(/^http:\/\//i, "https://"))
    if (!normalized) continue

    const parsed = new URL(normalized)
    if (SOCIAL_HOST_PATTERN.test(parsed.hostname)) continue
    if (SKIP_HOST_PATTERN.test(parsed.hostname) || SKIP_PATH_PATTERN.test(parsed.pathname + parsed.search)) {
      continue
    }

    const key = `${parsed.hostname}${parsed.pathname}`.toLowerCase().replace(/\/$/, "")
    if (seen.has(key)) continue
    seen.add(key)

    links.push({
      company: companyFromUrl(normalized),
      url: normalized,
      sourceSnippet: snippetAround(text, match[0] ?? normalized),
      purpose: purposeFromUrl(normalized),
    })
  }

  // A careers link is the role itself; a bare homepage is only a hint. Keep the email's order within each group.
  const careers = links.filter((link) => link.purpose === "careers")
  const rest = links.filter((link) => link.purpose !== "careers")
  return [...careers, ...rest].slice(0, limit)
}
