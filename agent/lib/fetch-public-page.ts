import { resolveRedirectTarget, safePublicUrl } from "./safe-url"

const FETCH_TIMEOUT_MS = 10_000
const MAX_BODY_BYTES = 512 * 1024
const MAX_REDIRECTS = 4
const USER_AGENT = "polly-job-inbox/1.0 (+https://github.com/vercel/eve)"

export type PublicHtml = { html: string; finalUrl: string }

/**
 * Fetches one public page. Redirects are followed by hand so each hop is checked: a link in an
 * email must never lead the agent to a private address.
 */
export async function fetchPublicHtml(url: string): Promise<PublicHtml | null> {
  const firstUrl = safePublicUrl(url)
  if (!firstUrl) return null
  let currentUrl: string = firstUrl

  const controller = new AbortController()
  const timeout = setTimeout(() => controller.abort(), FETCH_TIMEOUT_MS)
  try {
    for (let hop = 0; hop <= MAX_REDIRECTS; hop += 1) {
      const response: Response = await fetch(currentUrl, {
        method: "GET",
        headers: {
          Accept: "text/html,application/xhtml+xml,text/plain;q=0.9,*/*;q=0.8",
          "User-Agent": USER_AGENT,
        },
        redirect: "manual",
        signal: controller.signal,
      })

      if (response.status >= 300 && response.status < 400) {
        const location = response.headers.get("location")
        const nextUrl: string | null = location ? resolveRedirectTarget(location, currentUrl) : null
        if (!nextUrl) return null
        currentUrl = nextUrl
        continue
      }
      if (!response.ok) return null

      const contentType = response.headers.get("content-type") ?? ""
      if (!/text\/html|text\/plain|application\/xhtml/.test(contentType)) return null

      const buffer = await response.arrayBuffer()
      const capped = buffer.byteLength > MAX_BODY_BYTES ? buffer.slice(0, MAX_BODY_BYTES) : buffer
      return { html: new TextDecoder("utf-8", { fatal: false }).decode(capped), finalUrl: currentUrl }
    }
    return null
  } catch {
    return null
  } finally {
    clearTimeout(timeout)
  }
}
