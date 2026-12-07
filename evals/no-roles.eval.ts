import { defineEval } from "eve/evals"
import { includes } from "eve/evals/expect"

export default defineEval({
  description: "An email with no link gets a plain answer, and nothing is ranked or drafted.",
  async test(t) {
    const turn = await t.send("Fwd: lunch on Thursday?\n\nAre you free at noon?")
    t.succeeded()
    t.check(turn.reply, includes("I didn't find a link to a role or a company in that email."))
    t.calledTool("scan_forwarded_email", { count: 1 })
  },
})
