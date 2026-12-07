import { createMemoryState } from "@chat-adapter/state-memory"
import { createRedisState } from "@chat-adapter/state-redis"
import type { StateAdapter } from "chat"

/**
 * Where the email channel keeps thread subscriptions and its record of emails already handled.
 * Set REDIS_URL for a real deployment: memory is per server instance, so a webhook that is
 * delivered to two instances could otherwise be answered twice.
 */
export function createChatState(): StateAdapter {
  const redisUrl = process.env.REDIS_URL?.trim()
  if (redisUrl) return createRedisState({ url: redisUrl, keyPrefix: "polly-job-inbox" })
  if (process.env.VERCEL_ENV === "production") {
    console.warn("polly-job-inbox: REDIS_URL is not set, so chat state is kept in memory.")
  }
  return createMemoryState()
}
