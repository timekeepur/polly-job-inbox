import { defineAgent } from "eve"
import { useMockModel } from "./lib/config"
import { scriptedModel } from "./lib/mock-model"

export default defineAgent({
  // POLLY_MOCK_MODEL=1 swaps in a scripted model, so `npm run eval` needs no model key.
  model: useMockModel() ? scriptedModel : "anthropic/claude-opus-5.5",
  // A forwarded email is untrusted text, so the agent gets no shell, no files and no open
  // fetching. Its tools are the four in agent/tools, plus web_search for follow-up questions.
  defaultTools: false,
})
