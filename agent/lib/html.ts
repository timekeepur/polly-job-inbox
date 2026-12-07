const MAX_PAGE_TEXT_CHARS = 12_000
const MAILTO_HREF = /mailto:([^\s"'?&>]+)/gi
const SKIP_MAIL_PATTERN = /(noreply|no-reply|unsubscribe|privacy|legal|bounce)/i

export function extractTextFromHtml(html: string): string {
  const text = html
    .replace(/<script[\s\S]*?<\/script>/gi, " ")
    .replace(/<style[\s\S]*?<\/style>/gi, " ")
    .replace(/<nav[\s\S]*?<\/nav>/gi, " ")
    .replace(/<footer[\s\S]*?<\/footer>/gi, " ")
    .replace(/<header[\s\S]*?<\/header>/gi, " ")
    .replace(/<[^>]+>/g, " ")
    .replace(/&nbsp;/gi, " ")
    .replace(/&amp;/gi, "&")
    .replace(/&lt;/gi, "<")
    .replace(/&gt;/gi, ">")
    .replace(/&#39;/gi, "'")
    .replace(/&quot;/gi, '"')
    .replace(/\s+/g, " ")
    .trim()
  return text.length > MAX_PAGE_TEXT_CHARS ? text.slice(0, MAX_PAGE_TEXT_CHARS) : text
}

export function extractTitle(html: string): string {
  const match = html.match(/<title[^>]*>([\s\S]*?)<\/title>/i)
  return extractTextFromHtml(match?.[1] ?? "")
}

/** Addresses a page publishes in a mailto link. The only emails a draft is ever addressed to. */
export function extractMailtoAddresses(html: string): string[] {
  const found: string[] = []
  const seen = new Set<string>()
  for (const match of html.matchAll(MAILTO_HREF)) {
    let raw = ""
    try {
      raw = decodeURIComponent(match[1] ?? "").split("?")[0]?.trim().toLowerCase() ?? ""
    } catch {
      continue
    }
    if (!raw || !raw.includes("@") || SKIP_MAIL_PATTERN.test(raw)) continue
    if (seen.has(raw)) continue
    seen.add(raw)
    found.push(raw)
  }
  return found
}

/** Links in an HTML email, as plain URLs. A text-only body often drops them. */
export function extractHrefs(html: string): string[] {
  const hrefs: string[] = []
  for (const match of html.matchAll(/<a\b[^>]*href=["'](https?:\/\/[^"']+)["']/gi)) {
    const href = match[1]?.replace(/&amp;/gi, "&")
    if (href) hrefs.push(href)
  }
  return [...new Set(hrefs)]
}
