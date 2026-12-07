import type { CandidateProfile, FitSource, RoleFitScore, RolePage, RoleProof } from "./types"

/**
 * The benchmark. It is plain arithmetic on purpose: the same resume and the same posting always
 * get the same score, and every point traces back to a line a person can read in `reasons`.
 * The model never scores a role. It only writes the sentence that explains the top picks.
 */

const STOP_WORDS = new Set([
  "and", "the", "for", "with", "from", "that", "this", "our", "your", "you", "are", "was", "has",
  "have", "will", "who", "into", "across", "team", "teams", "work", "role", "senior", "lead", "staff",
])

function normalizeText(value: string): string {
  return value.toLowerCase().replace(/[^a-z0-9\s]/g, " ")
}

/** "systems" and "system" are one word here. */
function singular(token: string): string {
  return token.length > 4 && token.endsWith("s") && !token.endsWith("ss") ? token.slice(0, -1) : token
}

function tokens(value: string): string[] {
  return normalizeText(value)
    .split(/\s+/)
    .filter((token) => token.length >= 3 && !STOP_WORDS.has(token))
    .map(singular)
}

/** How many of the query's words the text uses, 6 points each, 30 at most. */
export function overlapScore(query: string, ...fields: Array<string | null | undefined>): number {
  const queryTokens = [...new Set(tokens(query))]
  if (queryTokens.length === 0) return 0
  const haystack = new Set(tokens(fields.filter(Boolean).join(" ")))
  let hits = 0
  for (const token of queryTokens) {
    if (haystack.has(token)) hits += 1
  }
  return Math.min(30, hits * 6)
}

/**
 * How well a job title appears in a posting: 1 when every word is there, 0.5 when most are
 * (at least two, and more than half), 0 otherwise. "Product Designer" is a close match for
 * "Product Design Engineer", not the same job.
 */
export function titleMatch(title: string, roleText: string): 0 | 0.5 | 1 {
  const titleTokens = [...new Set(tokens(title))]
  if (titleTokens.length === 0) return 0
  const haystack = new Set(tokens(roleText))
  const hits = titleTokens.filter((token) => haystack.has(token)).length
  if (hits === titleTokens.length) return 1
  return hits >= 2 && hits / titleTokens.length > 0.5 ? 0.5 : 0
}

function pickProof(profile: CandidateProfile, roleText: string): RoleProof {
  const roleTokens = new Set(tokens(roleText))
  const project =
    profile.projects.find((candidate) =>
      tokens(`${candidate.title} ${candidate.proof}`).some((token) => token.length >= 4 && roleTokens.has(token)),
    ) ?? null
  if (project) return { kind: "project", label: project.title, url: project.url }
  if (profile.wallet) return { kind: "wallet", label: "PromptHaus Skills Wallet", url: profile.wallet.recruiterUrl }
  if (profile.portfolioUrl) return { kind: "portfolio", label: "Portfolio", url: profile.portfolioUrl }
  return { kind: "resume", label: "Resume", url: null }
}

/**
 * One entry per company. The first page is the link from the email (the posting), so its URL and
 * title stay; the careers and about pages only add text and public addresses.
 */
export function mergeRolePages(pages: RolePage[]): RolePage[] {
  const byCompany = new Map<string, RolePage>()
  for (const page of pages) {
    const key = page.company.toLowerCase()
    const existing = byCompany.get(key)
    if (!existing) {
      byCompany.set(key, page)
      continue
    }
    byCompany.set(key, {
      ...existing,
      textExcerpt: `${existing.textExcerpt}\n${page.textExcerpt}`.slice(0, 4_000),
      hiringTitle: existing.hiringTitle ?? page.hiringTitle,
      mailtoAddresses: [...new Set([...existing.mailtoAddresses, ...page.mailtoAddresses])],
    })
  }
  return [...byCompany.values()]
}

export function scoreRoleFit(profile: CandidateProfile, pages: RolePage[]): RoleFitScore[] {
  const scored: RoleFitScore[] = []

  for (const page of mergeRolePages(pages)) {
    const roleText = `${page.title}\n${page.textExcerpt}`
    const resume = profile.resume
    const reasons: string[] = []
    let fitScore = 0
    let fitSource: FitSource = "none"
    const credit = (source: FitSource) => {
      if (fitSource === "none") fitSource = source
    }

    // The resume leads: the role you are aiming for, then the role you hold now.
    const target = profile.targetRole ? titleMatch(profile.targetRole, roleText) : 0
    if (target > 0) {
      fitScore += 40 * target
      credit("resume")
      reasons.push(`${target === 1 ? "Matches" : "Close to"} your target role: ${profile.targetRole}`)
    }
    const current = resume.currentRole ? titleMatch(resume.currentRole.title, roleText) : 0
    if (current > 0) {
      fitScore += 24 * current
      credit("resume")
      reasons.push(`${current === 1 ? "Matches" : "Close to"} your current role: ${resume.currentRole!.title}`)
    }
    const pastTitle = resume.pastRoleTitles.find((title) => titleMatch(title, roleText) === 1)
    if (pastTitle) {
      fitScore += 8
      credit("resume")
      reasons.push(`You have held this role: ${pastTitle}`)
    }
    const openRole = profile.openToRoles.find((role) => titleMatch(role, roleText) === 1)
    if (openRole) {
      fitScore += 10
      credit("resume")
      reasons.push(`You are open to: ${openRole}`)
    }

    const skillScore = overlapScore([resume.stem, ...resume.strengths].filter(Boolean).join(" "), roleText)
    if (skillScore > 0) {
      fitScore += Math.min(20, skillScore)
      credit("resume")
      if (resume.stem) reasons.push(`Uses your depth in ${resume.stem}`)
    }

    const projectScore = overlapScore(
      profile.projects.flatMap((project) => [project.title, project.proof]).join(" "),
      roleText,
    )
    if (projectScore > 0) {
      fitScore += Math.min(15, projectScore)
      credit("project")
      const top = profile.projects[0]
      if (top) reasons.push(`Related project: ${top.title}`)
    }

    // A Skills Wallet adds verified evidence on top of the resume. It can lift a role, never carry it alone.
    const wallet = profile.wallet
    if (wallet) {
      if (wallet.northStar && titleMatch(wallet.northStar, roleText) === 1) {
        fitScore += 10
        credit("wallet")
        reasons.push(`Matches your PromptHaus goal: ${wallet.northStar}`)
      }
      const pathway = wallet.completedPathways.find((destination) => titleMatch(destination, roleText) === 1)
      if (pathway) {
        fitScore += 8
        credit("wallet")
        reasons.push(`Verified pathway: ${pathway}`)
      }
    }

    fitScore += Math.min(8, overlapScore(profile.headline ?? "", roleText))
    if (fitScore <= 0) continue

    scored.push({
      company: page.company,
      url: page.url,
      title: page.title,
      hiringTitle: page.hiringTitle,
      fitScore: Math.min(100, Math.round(fitScore)),
      fitSource,
      reasons: [...new Set(reasons)].slice(0, 8),
      proof: pickProof(profile, roleText),
    })
  }

  return scored.sort((left, right) => right.fitScore - left.fitScore)
}
