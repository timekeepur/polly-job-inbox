import { defineEval } from "eve/evals"
import { includes, satisfies } from "eve/evals/expect"
import { FIXTURE_NEWSLETTER } from "../agent/lib/fixtures"

const text = (value: unknown) => String(value)

export default defineEval({
  description: "A forwarded newsletter comes back as ranked picks, in the tool order the procedure sets.",
  async test(t) {
    const turn = await t.send(FIXTURE_NEWSLETTER)
    t.succeeded()
    t.noFailedCalls()
    t.toolOrder(["scan_forwarded_email", "load_candidate_profile", "rank_roles", "compose_outreach_drafts"])

    // The newsletter is recognised by name, and the two roles that fit the resume are ranked.
    t.check(turn.reply, includes("I picked 2 roles from the a16z Build newsletter"))
    t.check(turn.reply, includes("1. Northwind: Product Design Engineer"))
    t.check(turn.reply, includes("2. Larkspur: Founding Product Designer"))
    // The payroll role shares nothing with the resume, so it is left out.
    t.check(turn.reply, satisfies((value) => !/quillon/i.test(text(value)), "leaves out the role that does not fit"))
    t.check(
      turn.reply,
      satisfies((value) => !/[–—]/.test(text(value)), "no em or en dashes"),
    )
  },
})
