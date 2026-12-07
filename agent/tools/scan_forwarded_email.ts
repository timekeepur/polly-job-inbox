import { defineTool } from "eve/tools"
import { z } from "zod"
import { replyCopy } from "../lib/copy"
import { extractRoleLinks } from "../lib/extract-links"
import { fetchRolePages } from "../lib/fetch-role-pages"
import { forwardedTextFrom } from "../lib/inbox"
import { detectNewsletter } from "../lib/newsletters"
import { mergeRolePages } from "../lib/score-role-fit"
import { scout } from "../lib/state"
import { MAX_COMPANIES } from "../lib/types"

type TextPart = { type: string; text?: string }

/** The latest thing the person sent: the forwarded email. */
function latestUserText(messages: ReadonlyArray<{ role: string; content: unknown }>): string {
  for (let index = messages.length - 1; index >= 0; index -= 1) {
    const message = messages[index]!
    if (message.role !== "user") continue
    const text =
      typeof message.content === "string"
        ? message.content
        : Array.isArray(message.content)
          ? (message.content as TextPart[])
              .filter((part) => part.type === "text" && typeof part.text === "string")
              .map((part) => part.text)
              .join("\n")
          : ""
    if (/https?:\/\//i.test(text)) return text
  }
  return ""
}

export default defineTool({
  description:
    "Step 1. Read the forwarded email, find the links to roles and companies, and fetch their public pages. Call it with no input: it reads the email the person just sent. Returns the companies found and the newsletter's name when it is a known one.",
  label: { start: () => "Reading the email" },
  inputSchema: z.object({
    text: z
      .string()
      .optional()
      .describe("Leave this out. Set it only when the person pasted a job link in a later message."),
  }),
  async execute({ text }, ctx) {
    const sourceText = forwardedTextFrom(text?.trim() || latestUserText(ctx.messages))
    const candidates = extractRoleLinks(sourceText, MAX_COMPANIES + 40)
    if (candidates.length === 0) {
      return { error: "no_links" as const, message: `${replyCopy.noLinks} ${replyCopy.noLinksNext}` }
    }

    const links = candidates.slice(0, MAX_COMPANIES)
    const ignoredCount = candidates.length - links.length
    const pages = await fetchRolePages(links)
    const source = detectNewsletter({ text: sourceText })

    scout.update(() => ({
      sourceText,
      sourceLabel: source?.label ?? null,
      ignoredCount,
      pages,
      profile: null,
      ranked: [],
    }))

    return {
      source: source?.label ?? null,
      companies: mergeRolePages(pages).map((page) => ({ company: page.company, url: page.url, title: page.title })),
      ignoredCount,
    }
  },
})
