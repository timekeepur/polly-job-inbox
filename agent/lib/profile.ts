import { prompthausUsername, resumeUrl, useFixtures } from "./config"
import { FIXTURE_PROFILE } from "./fixtures"
import { fetchWalletProfile, type WalletProfile } from "./prompthaus"
import { loadResumeProfile, ResumeError, type ResumeProfile } from "./resume"
import type { CandidateProfile } from "./types"

export type ProfileResult =
  | { ok: true; profile: CandidateProfile; notes: string[] }
  | { ok: false; error: "profile_not_configured" | "resume_unreadable"; message: string }

/** The resume leads. A Skills Wallet adds verified evidence and fills what the resume leaves out. */
export function mergeProfile(resume: ResumeProfile | null, wallet: WalletProfile | null): CandidateProfile | null {
  if (!resume && !wallet) return null
  const name = resume?.name || wallet?.displayName || wallet?.wallet.username
  if (!name) return null

  const projects = [...(resume?.projects ?? [])]
  for (const project of wallet?.projects ?? []) {
    if (!projects.some((existing) => existing.title.toLowerCase() === project.title.toLowerCase())) {
      projects.push(project)
    }
  }

  return {
    name,
    headline: resume?.headline ?? wallet?.headline ?? null,
    targetRole: resume?.targetRole ?? wallet?.targetRole ?? null,
    openToRoles: wallet?.openToRoles ?? [],
    resume: resume?.resume ?? wallet!.resume,
    projects: projects.slice(0, 6),
    portfolioUrl: resume?.portfolioUrl ?? wallet?.portfolioUrl ?? null,
    wallet: wallet?.wallet ?? null,
  }
}

/**
 * Builds the person the roles are ranked against, from RESUME_URL and, when set,
 * PROMPTHAUS_USERNAME. Either one is enough. A wallet that cannot be reached never blocks a run.
 */
export async function loadCandidateProfile(): Promise<ProfileResult> {
  if (useFixtures()) return { ok: true, profile: FIXTURE_PROFILE, notes: [] }

  const url = resumeUrl()
  const username = prompthausUsername()
  if (!url && !username) {
    return {
      ok: false,
      error: "profile_not_configured",
      message: "Set RESUME_URL to a public link to your resume (a PDF works).",
    }
  }

  const notes: string[] = []
  const [resume, wallet] = await Promise.all([
    url
      ? loadResumeProfile(url).catch((error: unknown) => {
          notes.push(error instanceof ResumeError ? error.message : "The resume could not be read.")
          return null
        })
      : Promise.resolve(null),
    username ? fetchWalletProfile(username) : Promise.resolve(null),
  ])
  if (username && !wallet) notes.push(`No public PromptHaus Skills Wallet was found for "${username}".`)

  const profile = mergeProfile(resume, wallet)
  if (!profile) {
    return { ok: false, error: "resume_unreadable", message: notes.join(" ") || "The resume could not be read." }
  }
  return { ok: true, profile, notes }
}
