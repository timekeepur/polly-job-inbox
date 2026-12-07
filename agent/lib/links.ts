/** Links in the reply: where to apply, and a Mail draft that opens from your own account. */

export type ApplyLink = {
  url: string
  /** A job posting has its own form; anything else is a careers page to look through. */
  kind: "posting" | "careers"
}

const POSTING_PATH = /\/(?:jobs?|positions?|openings?|roles?|careers?)\/[^/?#]*[a-z0-9-]{6,}/i

/**
 * The page with the application form. Ashby and Lever keep the form one step past the posting,
 * so the link goes straight there. Greenhouse, Workable and most company sites show the form on
 * the posting itself.
 */
export function applyLinkFor(postingUrl: string): ApplyLink {
  let url: URL
  try {
    url = new URL(postingUrl)
  } catch {
    return { url: postingUrl, kind: "careers" }
  }
  const host = url.hostname.toLowerCase()
  const parts = url.pathname.split("/").filter(Boolean)

  if (host === "jobs.ashbyhq.com" && parts.length >= 2) {
    const base = `${url.origin}/${parts[0]}/${parts[1]}`
    return { url: `${base}/application`, kind: "posting" }
  }
  if (host === "jobs.lever.co" && parts.length >= 2) {
    const base = `${url.origin}/${parts[0]}/${parts[1]}`
    return { url: `${base}/apply`, kind: "posting" }
  }
  if (/(^|\.)greenhouse\.io$/.test(host) && parts.includes("jobs")) {
    return { url: postingUrl, kind: "posting" }
  }
  if (host === "apply.workable.com" && parts.includes("j")) {
    return { url: postingUrl, kind: "posting" }
  }
  if (url.searchParams.has("gh_jid") || url.searchParams.has("ashby_jid") || POSTING_PATH.test(url.pathname)) {
    return { url: postingUrl, kind: "posting" }
  }
  return { url: postingUrl, kind: "careers" }
}

/** Parentheses would end a Markdown link early, so they are encoded too. */
function encodeForLink(value: string): string {
  return encodeURIComponent(value).replace(/\(/g, "%28").replace(/\)/g, "%29")
}

/** A `mailto:` link that opens a filled draft in Mail. The recipient can be empty. */
export function mailDraftLink(input: { to: string | null; subject: string; body: string }): string {
  const to = input.to ? encodeForLink(input.to).replace(/%40/g, "@") : ""
  const query = [`subject=${encodeForLink(input.subject)}`, `body=${encodeForLink(input.body)}`]
  return `mailto:${to}?${query.join("&")}`
}

const BOARD_WORDS = /\b(careers?|jobs?|job board|hiring|ashby|greenhouse|lever|workable|linkedin|open roles?|join us)\b/i

/**
 * The job title from a posting's page title, such as "Product Designer" from
 * "Product Designer - Embo | Ashby". Null when the title names no role.
 */
export function roleTitleFromPage(pageTitle: string, company: string): string | null {
  const companyKey = company.trim().toLowerCase()
  const segments = pageTitle
    .split(/\s+[-|·–—:@]\s+|\s+at\s+/i)
    .map((segment) => segment.trim())
    .filter(Boolean)
  for (const segment of segments) {
    const lower = segment.toLowerCase()
    if (lower === companyKey || lower.startsWith(`${companyKey} `)) continue
    if (BOARD_WORDS.test(segment)) continue
    const words = segment.split(/\s+/)
    if (words.length > 8) continue
    return segment.replace(/[.,;]+$/, "")
  }
  return null
}
