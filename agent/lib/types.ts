export const MAX_COMPANIES = 8
export const MAX_PAGES_PER_COMPANY = 3
export const MAX_DRAFTS = 5

export type PagePurpose = "careers" | "docs" | "product" | "about" | "other"

/** A link found in the forwarded email. */
export type RoleLink = {
  company: string
  url: string
  sourceSnippet: string
  purpose: PagePurpose
}

/** A public page fetched for one company. */
export type RolePage = {
  company: string
  url: string
  title: string
  purpose: PagePurpose
  textExcerpt: string
  hiringTitle: string | null
  mailtoAddresses: string[]
}

/** What the resume says. Every field comes from the resume text, never from a guess. */
export type ResumeEvidence = {
  /** The most recent role on the resume. */
  currentRole: { title: string; employer: string } | null
  /** Earlier role titles, newest first. */
  pastRoleTitles: string[]
  /** The deepest skill, such as "Product design". */
  stem: string | null
  strengths: string[]
  /** Outcomes as short lines, such as "Cut onboarding time 40% at Acme". */
  outcomes: string[]
}

export type ProfileProject = {
  title: string
  url: string | null
  proof: string
}

/** An optional PromptHaus Skills Wallet: quiz-backed credentials a recruiter can verify. */
export type SkillsWallet = {
  username: string
  url: string
  recruiterUrl: string
  credentialLabels: string[]
  northStar: string | null
  completedPathways: string[]
}

/** The person the roles are ranked against. */
export type CandidateProfile = {
  name: string
  headline: string | null
  targetRole: string | null
  openToRoles: string[]
  resume: ResumeEvidence
  projects: ProfileProject[]
  portfolioUrl: string | null
  wallet: SkillsWallet | null
}

export type FitSource = "resume" | "project" | "wallet" | "none"

export type RoleProof = {
  kind: "project" | "portfolio" | "wallet" | "resume"
  label: string
  url: string | null
}

export type RoleFitScore = {
  company: string
  url: string
  title: string
  hiringTitle: string | null
  fitScore: number
  fitSource: FitSource
  reasons: string[]
  proof: RoleProof
}

export type RecipientStatus = "found" | "mentioned" | "page_only"
export type RecipientChannel = "email" | "x" | "linkedin" | "title"

export type RoleRecipient = {
  status: RecipientStatus
  channel: RecipientChannel
  email: string | null
  name: string | null
  handle: string | null
  label: string
}

/** The model's notes on one role, written from the posting. Compose validates them. */
export type RoleNote = {
  url: string
  roleTitle?: string
  whyLine?: string
}

export type OutreachDraft = {
  rank: number
  company: string
  /** The job posting, or the careers page when no posting was found. */
  url: string
  /** The job title, such as "Product Designer". Null when the posting named none. */
  roleTitle: string | null
  fitScore: number
  fitReason: string
  subject: string
  body: string
  /** True when the body holds a blank for the sender to fill in. */
  hasBlank: boolean
  recipient: RoleRecipient
}

/** A newsletter the agent knows by name. See newsletters.ts. */
export type NewsletterSource = {
  id: string
  /** Reads well after "in", such as "the a16z Build newsletter". */
  label: string
}
