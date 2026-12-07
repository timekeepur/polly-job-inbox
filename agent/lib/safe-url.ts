/**
 * Every URL the agent fetches comes from an email, so each one is checked first: HTTPS only, no
 * credentials in the URL, and no host that points back into a private network.
 */

const MAX_URL_LENGTH = 2048

const BLOCKED_HOSTNAMES = new Set([
  "localhost",
  "127.0.0.1",
  "0.0.0.0",
  "::1",
  "metadata.google.internal",
  "169.254.169.254",
])

export function normalizeHttpsUrl(raw: string): string | null {
  const trimmed = raw.trim()
  if (!trimmed || trimmed.length > MAX_URL_LENGTH) return null

  let parsed: URL
  try {
    parsed = new URL(trimmed)
  } catch {
    return null
  }

  if (parsed.protocol !== "https:") return null
  if (parsed.username || parsed.password) return null
  if (!parsed.hostname) return null
  return parsed.toString()
}

export function isHostnameBlocked(hostname: string): boolean {
  const host = hostname.toLowerCase().replace(/\.$/, "").replace(/^\[|\]$/g, "")
  if (BLOCKED_HOSTNAMES.has(host)) return true
  if (host.endsWith(".localhost") || host.endsWith(".local") || host.endsWith(".internal")) return true

  if (/^127\./.test(host)) return true
  if (/^10\./.test(host)) return true
  if (/^192\.168\./.test(host)) return true
  if (/^169\.254\./.test(host)) return true
  if (/^0\./.test(host)) return true

  const parts = host.split(".").map((part) => Number.parseInt(part, 10))
  if (parts.length === 4 && parts.every((part) => !Number.isNaN(part))) {
    if (parts[0] === 172 && parts[1]! >= 16 && parts[1]! <= 31) return true
    if (parts[0] === 100 && parts[1]! >= 64 && parts[1]! <= 127) return true
  }

  if (host.includes(":")) {
    if (host === "::1" || host === "::" || /^f[cd]/.test(host) || host.startsWith("fe80")) return true
    if (host.startsWith("::ffff:")) return true
  }
  return false
}

/** A URL that is safe to fetch, or null. */
export function safePublicUrl(raw: string): string | null {
  const normalized = normalizeHttpsUrl(raw)
  if (!normalized) return null
  return isHostnameBlocked(new URL(normalized).hostname) ? null : normalized
}

/** Where a redirect leads, checked the same way as the first URL. */
export function resolveRedirectTarget(location: string, baseUrl: string): string | null {
  try {
    return safePublicUrl(new URL(location, baseUrl).toString())
  } catch {
    return null
  }
}
