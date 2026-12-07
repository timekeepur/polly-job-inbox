import { localDev, vercelOidc } from "eve/channels/auth"
import { eveChannel } from "eve/channels/eve"

/**
 * Who may open a session over HTTP: this project's own Vercel deployments, and `eve dev` or
 * `eve eval` on your machine. There is no public entry. Email is the way in for everyone else,
 * and agent/channels/resend.ts checks each sender against INBOX_ALLOWLIST.
 */
export default eveChannel({
  auth: [vercelOidc(), localDev()],
})
