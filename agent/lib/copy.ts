/**
 * Every word a person reads: the email you send from your own inbox, and the reply the agent
 * emails back. Change the voice here.
 */

/** The warm email you send from Mail. */
export const draftCopy = {
  greetingNamed: (firstName: string) => `Hi ${firstName},`,
  greetingDefault: "Hi there,",
  introWithTitle: (firstName: string, title: string) => `I'm ${firstName}, ${withArticle(title)}.`,
  introNoTitle: (firstName: string) => `I'm ${firstName}.`,
  sawRole: (roleTitle: string | null, company: string, source: string) => {
    const role = roleTitle ? `the ${roleTitle} role at ${company}` : `an open role at ${company}`
    return source ? `I saw ${role} in ${source}.` : `I saw ${role}.`
  },
  /** The blank a person fills in when no honest why line could be written for them. */
  personalize: "[Add one sentence here about why this role fits you.]",
  resumeAttached: "My resume is attached.",
  moreWork: "More of my work:",
  portfolio: (url: string) => `Portfolio: ${url}`,
  wallet: (url: string) => `Verified skills on PromptHaus: ${url}`,
  thanks: "Thanks for your time. I'd love to learn more about the role.",
  subject: (roleTitle: string | null, company: string) =>
    roleTitle ? `${roleTitle} at ${company}` : `Open role at ${company}`,
  roleFallback: "Open role",
} as const

/** The reply the agent emails back to you. */
export const replyCopy = {
  lead: (count: number, source: string) =>
    source
      ? `I picked ${count} ${count === 1 ? "role" : "roles"} from ${source} and drafted an email for each.`
      : `I picked ${count} ${count === 1 ? "role" : "roles"} and drafted an email for each.`,
  howItWorks:
    "Each pick has an apply link and a draft. Open the draft in Mail, attach your resume, then send it from your own account. I never email a company.",
  noMatch: "I didn't find a role in that email that lines up with your resume.",
  noMatchNext: "Forward a single job posting or a shorter list and I'll try again.",
  noLinks: "I didn't find a link to a role or a company in that email.",
  noLinksNext: "Forward the newsletter itself, or paste a link to a job posting.",
  rankedLine: (rank: number, company: string, roleTitle: string) => `${rank}. ${company}: ${roleTitle}`,
  fit: (score: number) => `Fit ${score}/100`,
  apply: "Apply",
  careersPage: "Careers page",
  openDraft: "Open this draft in Mail",
  blankNote: "This draft has one blank for you. Fill it in before you send.",
  contactNamed: (label: string) => `Contact named in the email: ${label}`,
  contactEmail: (email: string) => `Email on the posting: ${email}`,
  contactNone: "No public email. Use the apply link, or add a recipient in Mail.",
  subjectLine: (subject: string) => `Subject: ${subject}`,
  extraLinks: (count: number) => `I skipped ${count} more ${count === 1 ? "link" : "links"} to keep this short.`,
  benchmark: (wallet: boolean) =>
    wallet ? "Benchmarked against your resume and your PromptHaus Skills Wallet." : "Benchmarked against your resume.",
  walletInvite:
    "Have a PromptHaus Skills Wallet? Set PROMPTHAUS_USERNAME to add your verified skills to the benchmark. https://prompthausapp.com",
  fitFallback: "It lines up with the work on your resume.",
  profileMissing:
    "I can't rank roles yet because I have no resume to compare them with. Set RESUME_URL to a public link to your resume, then forward the email again.",
} as const

/** "a product design engineer", "an AI engineer". */
export function withArticle(title: string): string {
  const phrase = sentenceCaseTitle(title)
  const firstWord = phrase.split(" ")[0] ?? ""
  // An acronym is read letter by letter: "an ML engineer", "a UX designer".
  const vowelSound = /^[A-Z0-9]{2,}$/.test(firstWord) ? /^[AEFHILMNORSX]/.test(firstWord) : /^[aeio]/i.test(firstWord)
  return `${vowelSound ? "an" : "a"} ${phrase}`
}

/** "Product Design Engineer" reads as "product design engineer"; acronyms such as "AI" stay. */
export function sentenceCaseTitle(title: string): string {
  return title
    .trim()
    .split(/\s+/)
    .map((word) => (/^[A-Z0-9]{2,}$/.test(word) ? word : word.toLowerCase()))
    .join(" ")
}
