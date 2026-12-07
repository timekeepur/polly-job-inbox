import type { NewsletterSource } from "./types"

/**
 * Newsletters the agent knows by name. When a forwarded email matches one, every draft says where
 * the role was seen: "I saw the Product Designer role at Acme in the a16z Build newsletter."
 *
 * To add one, add an entry. `match` is tested against the subject and the first part of the body,
 * and the first entry that matches wins. An email that matches none still works: the agent
 * writes its own short label from the subject line.
 */
type NewsletterRule = NewsletterSource & { match: RegExp[] }

export const NEWSLETTERS: NewsletterRule[] = [
  {
    id: "a16z-build",
    label: "the a16z Build newsletter",
    match: [/\ba16z\b/i, /andreessen\s+horowitz/i],
  },
  // {
  //   id: "your-newsletter",
  //   label: "the Your Newsletter email",
  //   match: [/your newsletter/i, /@yournewsletter\.com/i],
  // },
]

/** How much of the body is searched. A newsletter names itself near the top. */
const HEAD_CHARS = 3_000

export function detectNewsletter(input: { subject?: string; text: string }): NewsletterSource | null {
  const haystack = `${input.subject ?? ""}\n${input.text.slice(0, HEAD_CHARS)}`
  for (const { match, ...source } of NEWSLETTERS) {
    if (match.some((pattern) => pattern.test(haystack))) return source
  }
  return null
}
