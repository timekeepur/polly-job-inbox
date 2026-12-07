import { createResendAdapter } from "@resend/chat-sdk-adapter"
import type { Message, Thread } from "chat"
import { chatSdkChannel } from "eve/channels/chat-sdk"
import { calls } from "eve/events"
import { createChatState } from "../lib/chat-state"
import { agentFromAddress } from "../lib/config"
import { inboundPrompt, inboundTitle, isAllowlistedSender, normalizeSenderEmail, withHtmlLinks } from "../lib/inbox"

/**
 * The inbox. Resend receives mail for the agent's address and posts it to /eve/v1/resend. An
 * email from someone on INBOX_ALLOWLIST starts a session, and the reply goes back on the same
 * thread. Mail from anyone else is dropped without a reply.
 */

const from = agentFromAddress()

type RawEmail = { from?: string; subject?: string; html?: string }

export const { bot, channel, send } = chatSdkChannel({
  userName: from.name,
  adapters: {
    resend: createResendAdapter({
      fromAddress: from.email,
      fromName: from.name,
      // Placeholders keep `eve dev` and `eve eval` starting without a Resend account.
      apiKey: process.env.RESEND_API_KEY?.trim() || "re_placeholder",
      webhookSecret: process.env.RESEND_WEBHOOK_SECRET?.trim() || "whsec_placeholder",
    }),
  },
  state: createChatState(),
  // Email cannot edit a sent message, so each reply posts once.
  streaming: false,
  // A second email on a thread waits for the first to finish.
  turnPolicy: "queue",
  events: {
    /**
     * The reply. When the turn composed drafts, the email is the one the tool built: every draft,
     * link and address exactly as code wrote it. Otherwise it is the model's text.
     */
    async "content.completed"(event, ctx) {
      const { kind, phase, value } = event.data
      const thread = ctx.channel.thread
      if (kind !== "text" || phase !== "reply" || typeof value !== "string" || !value || !thread) return

      const turnId = event.scope?.turnId
      const composed = turnId
        ? calls(ctx.view, { kind: "tool", name: "compose_outreach_drafts", turnId }).findLast(
            (call) => call.state === "completed",
          )
        : undefined
      const output = composed?.output as { emailMarkdown?: unknown } | undefined
      const email = typeof output?.emailMarkdown === "string" ? output.emailMarkdown : value
      await thread.post({ markdown: email })
    },
  },
})

function senderEmail(message: Message): string | null {
  if (message.author.email) return normalizeSenderEmail(message.author.email)
  return normalizeSenderEmail((message.raw as RawEmail | undefined)?.from ?? message.author.userId)
}

async function handleInbound(thread: Thread, message: Message) {
  const sender = senderEmail(message)
  if (!isAllowlistedSender(sender)) return

  const raw = message.raw as RawEmail | undefined
  const subject = raw?.subject?.trim() || "Forwarded email"
  const prompt = inboundPrompt({
    sender: sender ?? "unknown",
    subject,
    text: withHtmlLinks(message.text, raw?.html),
  })
  // The key stops a webhook that Resend retries from reaching the agent twice.
  await send(prompt, { thread, title: inboundTitle(subject), idempotencyKey: message.id })
}

bot.onNewMention(async (thread: Thread, message: Message) => {
  await thread.subscribe()
  await handleInbound(thread, message)
})

bot.onSubscribedMessage(async (thread: Thread, message: Message) => {
  await handleInbound(thread, message)
})

export default channel
