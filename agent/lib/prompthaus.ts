import type { ProfileProject, ResumeEvidence, SkillsWallet } from "./types"

/**
 * Optional: a PromptHaus Skills Wallet (https://prompthausapp.com). PromptHaus publishes a
 * person's quiz-backed AI credentials and career evidence at a public address, and this reads it
 * through the public API described at https://prompthausapp.com/api/openapi. No key is needed.
 *
 * With a wallet, the benchmark counts verified pathways as well as resume lines, and each draft
 * links the wallet so a recruiter can check the claim.
 */

const API_BASE = "https://prompthausapp.com"
const USERNAME_PATTERN = /^[a-z0-9][a-z0-9-]{1,30}[a-z0-9]$/
const FETCH_TIMEOUT_MS = 8_000

type Confirmed<T> = { value: T }

type ProfileRecord = {
  slug: string
  displayName: string | null
  headline: string | null
  portfolioUrl: string | null
  snapshot?: { northStar?: { destination?: string | null } | null } | null
  credentials?: Array<{ category: string; tier: string; accuracy: number }>
  careerEvidence?: {
    targetRole?: Confirmed<string> | null
    openToRoles?: Array<Confirmed<string>>
    roles?: Array<Confirmed<{ title: string; employer: string; startDate: string | null; endDate: string | null }>>
    tShape?: { stem: Confirmed<string> } | null
    strengths?: Array<Confirmed<string>>
    outcomes?: Array<Confirmed<{ metric: string; value: string; context: string }>>
  } | null
  projects?: Array<{ title: string; url: string | null; proof: string }>
  completedPathways?: Array<{ destination: string }>
}

export type WalletProfile = {
  wallet: SkillsWallet
  displayName: string | null
  headline: string | null
  portfolioUrl: string | null
  targetRole: string | null
  openToRoles: string[]
  /** Career evidence the person confirmed on PromptHaus. Used only when there is no resume. */
  resume: ResumeEvidence
  projects: ProfileProject[]
}

export function isPrompthausUsername(username: string): boolean {
  return USERNAME_PATTERN.test(username)
}

function startTime(value: string | null): number {
  const time = value ? Date.parse(value) : Number.NaN
  return Number.isNaN(time) ? 0 : time
}

export function walletProfileFromRecord(record: ProfileRecord): WalletProfile {
  const evidence = record.careerEvidence ?? null
  const roles = [...(evidence?.roles ?? [])]
    .map((role) => role.value)
    // Newest first: a role with no end date is the current one.
    .sort((left, right) => {
      const leftCurrent = left.endDate ? 0 : 1
      const rightCurrent = right.endDate ? 0 : 1
      if (leftCurrent !== rightCurrent) return rightCurrent - leftCurrent
      return startTime(right.startDate) - startTime(left.startDate)
    })
  const [current, ...past] = roles

  return {
    wallet: {
      username: record.slug,
      url: `${API_BASE}/u/${record.slug}`,
      recruiterUrl: `${API_BASE}/u/${record.slug}?mode=recruiter&ref=email`,
      credentialLabels: (record.credentials ?? [])
        .slice(0, 6)
        .map((credential) => `${credential.category} ${credential.tier} ${Math.round(credential.accuracy * 100)}%`),
      northStar: record.snapshot?.northStar?.destination?.trim() || null,
      completedPathways: (record.completedPathways ?? []).map((pathway) => pathway.destination),
    },
    displayName: record.displayName?.trim() || null,
    headline: record.headline?.trim() || null,
    portfolioUrl: record.portfolioUrl?.trim() || null,
    targetRole: evidence?.targetRole?.value.trim() || null,
    openToRoles: (evidence?.openToRoles ?? []).map((role) => role.value.trim()).filter(Boolean),
    resume: {
      currentRole: current ? { title: current.title.trim(), employer: current.employer.trim() } : null,
      pastRoleTitles: past.map((role) => role.title.trim()).filter(Boolean).slice(0, 4),
      stem: evidence?.tShape?.stem.value.trim() || null,
      strengths: (evidence?.strengths ?? []).map((strength) => strength.value.trim()).filter(Boolean).slice(0, 6),
      outcomes: (evidence?.outcomes ?? [])
        .map(({ value }) => {
          const line = [value.metric.trim(), value.value.trim()].filter(Boolean).join(": ")
          const context = value.context.trim()
          return context ? `${line} (${context})` : line
        })
        .filter(Boolean)
        .slice(0, 4),
    },
    projects: (record.projects ?? []).slice(0, 4).map((project) => ({
      title: project.title,
      url: project.url,
      proof: project.proof,
    })),
  }
}

/** The public Skills Wallet for a username, or null when there is none or it cannot be reached. */
export async function fetchWalletProfile(username: string): Promise<WalletProfile | null> {
  if (!isPrompthausUsername(username)) return null
  try {
    const response = await fetch(`${API_BASE}/api/profiles/${username}`, {
      headers: { Accept: "application/json" },
      signal: AbortSignal.timeout(FETCH_TIMEOUT_MS),
    })
    if (!response.ok) return null
    return walletProfileFromRecord((await response.json()) as ProfileRecord)
  } catch {
    return null
  }
}
