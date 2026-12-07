import { defineAgent } from "eve"
import { useMockModel } from "./lib/config"
import { scriptedModel } from "./lib/mock-model"

export default defineAgent({
  // POLLY_MOCK_MODEL=1 swaps in a scripted model, so `npm run eval` needs no model key.
  model: useMockModel() ? scriptedModel : "anthropic/claude-opus-5.5",
})
