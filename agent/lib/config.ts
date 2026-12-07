/**
 * Everything a deployment sets. All of it comes from environment variables, so a fork needs no
 * code change to work for a new person.
 */

const DEFAULT_AGENT_NAME = "Polly"
const PLACEHOLDER_FROM_EMAIL = "polly@example.com"
const DEFAULT_RESUME_MODEL = "anthropic/claude-sonnet-5"

function env(name: string): string {
  return process.env[name]?.trim() ?? ""
}

export function parseFromAddress(raw: string | undefined): { email: string; name: string } {
  const trimmed = raw?.trim() ?? ""
  if (!trimmed) return { email: PLACEHOLDER_FROM_EMAIL, name: DEFAULT_AGENT_NAME }

  const angled = trimmed.match(/^(.*)<([^>]+)>$/)
  if (angled) {
    const name = angled[1]?.trim().replace(/^["']|["']$/g, "") || DEFAULT_AGENT_NAME
    const email = angled[2]?.trim().toLowerCase() || PLACEHOLDER_FROM_EMAIL
    return { email, name }
  }
  return { email: trimmed.toLowerCase(), name: DEFAULT_AGENT_NAME }
}

/** The address the agent receives at and replies from, such as "Polly <polly@yourdomain.com>". */
export function agentFromAddress(): { email: string; name: string } {
  return parseFromAddress(process.env.AGENT_FROM_ADDRESS)
}

/** Only these senders get a reply. Empty means nobody does. */
export function inboxAllowlist(): string[] {
  return env("INBOX_ALLOWLIST")
    .split(/[,;\s]+/)
    .map((entry) => entry.trim().toLowerCase())
    .filter(Boolean)
}

/** A public HTTPS link to your resume: a PDF, or a text or Markdown file. */
export function resumeUrl(): string | null {
  return env("RESUME_URL") || null
}

/** Optional. Your PromptHaus username, to add a verified Skills Wallet to the benchmark. */
export function prompthausUsername(): string | null {
  return env("PROMPTHAUS_USERNAME").toLowerCase() || null
}

/** Optional. The name that signs each draft. Defaults to the name on the resume. */
export function senderNameOverride(): string | null {
  return env("SENDER_NAME") || null
}

/** Optional. The portfolio link in each draft. Defaults to the one on the resume. */
export function portfolioUrlOverride(): string | null {
  return env("PORTFOLIO_URL") || null
}

/** Optional. One sentence in your own voice that goes in every draft after the opening. */
export function pitchLine(): string | null {
  return env("PITCH_LINE") || null
}

/** The model that reads the resume into a profile. It runs once per resume file. */
export function resumeModel(): string {
  return env("RESUME_MODEL") || DEFAULT_RESUME_MODEL
}

/**
 * With POLLY_FIXTURES=1 the two network edges (job pages and the resume) return the sample data
 * in fixtures.ts. Evals and the local demo use it, so they need no network and no resume.
 */
export function useFixtures(): boolean {
  return env("POLLY_FIXTURES") === "1"
}

/** With POLLY_MOCK_MODEL=1 a scripted model drives the tools, so evals need no model key. */
export function useMockModel(): boolean {
  return env("POLLY_MOCK_MODEL") === "1"
}
