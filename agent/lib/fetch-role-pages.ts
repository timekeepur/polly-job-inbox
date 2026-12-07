import { useFixtures } from "./config"
import { companyFromUrl, isJobBoardHost, purposeFromUrl } from "./extract-links"
import { fetchPublicHtml } from "./fetch-public-page"
import { FIXTURE_PAGES } from "./fixtures"
import { extractMailtoAddresses, extractTextFromHtml, extractTitle } from "./html"
import { safePublicUrl } from "./safe-url"
import { MAX_COMPANIES, MAX_PAGES_PER_COMPANY, type PagePurpose, type RoleLink, type RolePage } from "./types"

const MAX_EXCERPT = 2_000
const MIN_USEFUL_TEXT = 80

type PageTarget = { url: string; purpose: PagePurpose }

/** The link from the email, then the company's own careers and about pages for more context. */
function pagesFor(seed: RoleLink): PageTarget[] {
  const pages: PageTarget[] = [{ url: seed.url, purpose: seed.purpose }]

  let origin: URL
  try {
    origin = new URL(seed.url)
  } catch {
    return pages
  }
  // A job board's own /careers and /about pages say nothing about the company hiring.
  if (isJobBoardHost(origin.hostname)) return pages

  const extras: PageTarget[] = [
    { url: `${origin.origin}/careers`, purpose: "careers" },
    { url: `${origin.origin}/about`, purpose: "about" },
  ]
  for (const extra of extras) {
    if (pages.length >= MAX_PAGES_PER_COMPANY) break
    const candidate = safePublicUrl(extra.url)
    if (!candidate) continue
    if (pages.some((page) => page.url.replace(/\/$/, "") === candidate.replace(/\/$/, ""))) continue
    pages.push({ url: candidate, purpose: extra.purpose })
  }
  return pages
}

function hiringTitleFromText(title: string, excerpt: string): string | null {
  const match = `${title}\n${excerpt}`.match(
    /\b((?:head of|vp of|director of)\s+[a-z][a-z ]{2,30}|(?:engineering|hiring|recruiting|talent) manager)\b/i,
  )
  const label = match?.[1]?.replace(/\s+/g, " ").trim()
  return label && label.length >= 8 ? label : null
}

async function fetchCompanyPages(link: RoleLink): Promise<RolePage[]> {
  const fetched = await Promise.all(
    pagesFor(link).map(async (target, index) => {
      const page = await fetchPublicHtml(target.url)
      if (!page) return null
      const textExcerpt = extractTextFromHtml(page.html).slice(0, MAX_EXCERPT)
      if (textExcerpt.length < MIN_USEFUL_TEXT) return null
      return { target, index, page, textExcerpt }
    }),
  )
  const found = fetched.filter((entry): entry is NonNullable<typeof entry> => entry !== null)

  // A tracking link redirects to the real posting, so the company is named after where it landed.
  const first = found.find((entry) => entry.index === 0)
  const landedElsewhere = first && new URL(first.page.finalUrl).hostname !== new URL(link.url).hostname
  const company = landedElsewhere ? companyFromUrl(first.page.finalUrl) : link.company

  return found.map(({ target, page, textExcerpt }) => {
    const title = extractTitle(page.html) || company
    return {
      company,
      url: page.finalUrl,
      title,
      purpose: landedElsewhere ? purposeFromUrl(page.finalUrl) : target.purpose,
      textExcerpt,
      hiringTitle: hiringTitleFromText(title, textExcerpt),
      mailtoAddresses: extractMailtoAddresses(page.html),
    }
  })
}

/**
 * Fetches the public pages behind each link. A link whose page cannot be read still counts: the
 * words around it in the email stand in for the page, so a role is never dropped silently.
 */
export async function fetchRolePages(links: RoleLink[], limit: number = MAX_COMPANIES): Promise<RolePage[]> {
  if (useFixtures()) return FIXTURE_PAGES

  const selected = links.slice(0, limit)
  const groups = await Promise.all(
    selected.map(async (link) => {
      const pages = await fetchCompanyPages(link)
      if (pages.length > 0) return pages
      return [
        {
          company: link.company,
          url: link.url,
          title: link.company,
          purpose: link.purpose,
          textExcerpt: link.sourceSnippet,
          hiringTitle: null,
          mailtoAddresses: [],
        } satisfies RolePage,
      ]
    }),
  )
  return groups.flat()
}
