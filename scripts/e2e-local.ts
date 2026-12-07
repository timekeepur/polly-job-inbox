/**
 * Proves the whole email round trip on your machine, with no accounts and no model key.
 *
 *   npm run e2e
 *
 * It starts a stand-in for the Resend API, starts the agent with the sample data and the scripted
 * model, then posts two signed "email.received" webhooks to /eve/v1/resend:
 *
 *   1. a forwarded newsletter from an allowlisted sender, which must be answered with the reply
 *      email the tools built;
 *   2. the same email from a stranger, which must get no reply.
 */
import { spawn } from "node:child_process"
import { writeFileSync } from "node:fs"
import { createHmac, randomBytes } from "node:crypto"
import { createServer, type IncomingMessage } from "node:http"
import type { AddressInfo } from "node:net"
import { FIXTURE_NEWSLETTER } from "../agent/lib/fixtures"

const ALLOWED_SENDER = "sam@allowed.example"
const STRANGER = "stranger@elsewhere.example"
const AGENT_ADDRESS = "polly@agent.example"
const WEBHOOK_SECRET = `whsec_${randomBytes(24).toString("base64")}`
const REPLY_TIMEOUT_MS = 90_000
const SILENCE_WINDOW_MS = 8_000

type ReceivedEmail = { id: string; from: string; subject: string; text: string }
type SentEmail = { to: string[]; subject: string; text?: string; html?: string }

const inbox = new Map<string, ReceivedEmail>()
const sent: SentEmail[] = []

async function readBody(request: IncomingMessage): Promise<string> {
  const chunks: Buffer[] = []
  for await (const chunk of request) chunks.push(chunk as Buffer)
  return Buffer.concat(chunks).toString("utf8")
}

/** The two Resend calls the email channel makes: read a received email, and send one. */
const fakeResend = createServer(async (request, response) => {
  const url = new URL(request.url ?? "/", "http://localhost")
  const json = (status: number, body: unknown) => {
    response.writeHead(status, { "content-type": "application/json" })
    response.end(JSON.stringify(body))
  }

  const received = url.pathname.match(/^\/emails\/receiving\/([^/]+)$/)
  if (request.method === "GET" && received) {
    const email = inbox.get(received[1] ?? "")
    if (!email) return json(404, { name: "not_found", message: "Email not found", statusCode: 404 })
    return json(200, {
      object: "email",
      id: email.id,
      message_id: `<${email.id}@mail.example>`,
      from: email.from,
      to: [AGENT_ADDRESS],
      cc: [],
      bcc: [],
      reply_to: [],
      subject: email.subject,
      text: email.text,
      html: null,
      headers: {},
      attachments: [],
      created_at: new Date().toISOString(),
    })
  }

  if (request.method === "POST" && url.pathname === "/emails") {
    sent.push(JSON.parse(await readBody(request)) as SentEmail)
    return json(200, { id: `sent_${sent.length}` })
  }

  return json(404, { name: "not_found", message: `No stand-in for ${request.method} ${url.pathname}`, statusCode: 404 })
})

function listen(): Promise<number> {
  return new Promise((resolve) => {
    fakeResend.listen(0, "127.0.0.1", () => resolve((fakeResend.address() as AddressInfo).port))
  })
}

function freePort(): Promise<number> {
  return new Promise((resolve) => {
    const probe = createServer()
    probe.listen(0, "127.0.0.1", () => {
      const { port } = probe.address() as AddressInfo
      probe.close(() => resolve(port))
    })
  })
}

/** Signs a webhook the way Resend does (Svix): HMAC-SHA256 over "id.timestamp.body". */
function signedHeaders(body: string): Record<string, string> {
  const id = `msg_${randomBytes(8).toString("hex")}`
  const timestamp = Math.floor(Date.now() / 1000).toString()
  const key = Buffer.from(WEBHOOK_SECRET.slice("whsec_".length), "base64")
  const signature = createHmac("sha256", key).update(`${id}.${timestamp}.${body}`).digest("base64")
  return {
    "content-type": "application/json",
    "svix-id": id,
    "svix-timestamp": timestamp,
    "svix-signature": `v1,${signature}`,
  }
}

async function deliver(agentUrl: string, email: ReceivedEmail, options: { signed: boolean }): Promise<number> {
  inbox.set(email.id, email)
  const body = JSON.stringify({
    type: "email.received",
    created_at: new Date().toISOString(),
    data: { email_id: email.id, from: email.from, to: [AGENT_ADDRESS], subject: email.subject, attachments: [] },
  })
  const headers = options.signed ? signedHeaders(body) : { "content-type": "application/json" }
  const response = await fetch(`${agentUrl}/eve/v1/resend`, {
    method: "POST",
    headers,
    body,
    signal: AbortSignal.timeout(30_000),
  })
  return response.status
}

async function waitFor(check: () => boolean, timeoutMs: number): Promise<boolean> {
  const deadline = Date.now() + timeoutMs
  while (Date.now() < deadline) {
    if (check()) return true
    await new Promise((resolve) => setTimeout(resolve, 250))
  }
  return check()
}

async function waitForHealth(agentUrl: string): Promise<boolean> {
  const deadline = Date.now() + 60_000
  while (Date.now() < deadline) {
    try {
      if ((await fetch(`${agentUrl}/eve/v1/health`, { signal: AbortSignal.timeout(2_000) })).ok) return true
    } catch {
      // Not up yet.
    }
    await new Promise((resolve) => setTimeout(resolve, 500))
  }
  return false
}

const results: Array<{ name: string; ok: boolean; detail?: string }> = []
function check(name: string, ok: boolean, detail?: string) {
  results.push({ name, ok, detail })
  console.log(`${ok ? "✓" : "✗"} ${name}${!ok && detail ? `\n    ${detail}` : ""}`)
}

const resendPort = await listen()
const agentPort = await freePort()
const agentUrl = `http://127.0.0.1:${agentPort}`

console.log(`Starting the agent on port ${agentPort} with a stand-in for Resend on port ${resendPort}.`)
const agent = spawn("npx", ["eve", "dev", "--no-ui", "--port", String(agentPort), "--logs", "error"], {
  env: {
    ...process.env,
    POLLY_FIXTURES: "1",
    POLLY_MOCK_MODEL: "1",
    AGENT_FROM_ADDRESS: `Polly <${AGENT_ADDRESS}>`,
    INBOX_ALLOWLIST: ALLOWED_SENDER,
    RESEND_API_KEY: "re_local_stand_in",
    RESEND_WEBHOOK_SECRET: WEBHOOK_SECRET,
    RESEND_BASE_URL: `http://127.0.0.1:${resendPort}`,
    REDIS_URL: "",
  },
  stdio: ["ignore", "pipe", "pipe"],
})
let agentLog = ""
agent.stdout.on("data", (chunk: Buffer) => (agentLog += chunk.toString()))
agent.stderr.on("data", (chunk: Buffer) => (agentLog += chunk.toString()))

let exitCode = 1
try {
  if (!(await waitForHealth(agentUrl))) throw new Error("The agent did not start within a minute.")

  const unsigned = await deliver(
    agentUrl,
    { id: "email_unsigned", from: ALLOWED_SENDER, subject: "Fwd: who's hiring", text: FIXTURE_NEWSLETTER },
    { signed: false },
  )
  check("an unsigned webhook is refused", unsigned === 401, `status ${unsigned}`)

  const stranger = await deliver(
    agentUrl,
    { id: "email_stranger", from: `A Stranger <${STRANGER}>`, subject: "Fwd: who's hiring", text: FIXTURE_NEWSLETTER },
    { signed: true },
  )
  check("a signed webhook is accepted", stranger === 200, `status ${stranger}`)
  await new Promise((resolve) => setTimeout(resolve, SILENCE_WINDOW_MS))
  check("a sender who is not on the allowlist gets no reply", sent.length === 0, `${sent.length} sent`)

  await deliver(
    agentUrl,
    { id: "email_allowed", from: `Sam Rivera <${ALLOWED_SENDER}>`, subject: "Fwd: a16z Build: who's hiring this week", text: FIXTURE_NEWSLETTER },
    { signed: true },
  )
  const replied = await waitFor(() => sent.length > 0, REPLY_TIMEOUT_MS)
  check("an allowlisted sender gets a reply", replied)

  const reply = sent[0]
  const text = `${reply?.text ?? ""}\n${reply?.html ?? ""}`
  check("the reply goes to the sender only", reply?.to?.length === 1 && reply.to[0] === ALLOWED_SENDER, JSON.stringify(reply?.to))
  check("the reply keeps the thread subject", /^Re: Fwd: a16z Build/.test(reply?.subject ?? ""), reply?.subject)
  check("the reply ranks the best role first", text.indexOf("Northwind") !== -1 && text.indexOf("Northwind") < text.indexOf("Larkspur"))
  check("the reply shows a fit score", /Fit 100\/100/.test(text))
  check("the reply has a link that opens each draft", (reply?.html ?? "").includes("mailto:jobs@northwind.example"))
  check("the reply is the email the tools built", text.includes("Benchmarked against your resume"))
  check("the role that does not fit is left out", !text.includes("Quillon"))
  check("a draft with no honest why line keeps a blank to fill in", text.includes("This draft has one blank for you"))

  // Set E2E_SAVE_HTML to a file path to keep the reply, for a look at what lands in the inbox.
  if (process.env.E2E_SAVE_HTML && reply?.html) writeFileSync(process.env.E2E_SAVE_HTML, reply.html)

  await new Promise((resolve) => setTimeout(resolve, 2_000))
  check("one email in, one email out", sent.length === 1, `${sent.length} sent`)

  exitCode = results.every((result) => result.ok) ? 0 : 1
} catch (error) {
  console.error(error instanceof Error ? error.message : error)
} finally {
  agent.kill("SIGTERM")
  fakeResend.close()
  if (exitCode !== 0 && agentLog.trim()) console.error(`\nAgent log:\n${agentLog.trim().slice(-4_000)}`)
}

console.log(exitCode === 0 ? "\nThe email round trip works." : "\nThe email round trip failed.")
process.exit(exitCode)
