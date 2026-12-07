import { defineEval } from "eve/evals"
import { FIXTURE_NEWSLETTER } from "../agent/lib/fixtures"

type ComposeOutput = { emailMarkdown?: string; drafts?: Array<{ recipient: { email: string | null } }> }

function email(value: unknown): string {
  return (value as ComposeOutput | undefined)?.emailMarkdown ?? ""
}

export default defineEval({
  description: "The reply email holds every draft, built by code, and never an address the pages did not publish.",
  async test(t) {
    await t.send(FIXTURE_NEWSLETTER)
    t.succeeded()

    // Each pick has its fit, an apply link and a draft that opens in Mail.
    t.calledTool("compose_outreach_drafts", {
      count: 1,
      output: (value) => {
        const body = email(value)
        return (
          body.includes("## 1. Northwind: Product Design Engineer") &&
          body.includes("Apply: https://northwind.example/careers/product-design-engineer") &&
          body.includes("[Open this draft in Mail](mailto:jobs@northwind.example?subject=") &&
          body.includes("> I'm Sam, a product design engineer.")
        )
      },
    })

    // The one address used is the one the posting itself publishes. The address on another
    // domain, and a guessed address for the person named in the newsletter, never appear.
    t.calledTool("compose_outreach_drafts", {
      output: (value) => {
        const body = email(value)
        return (
          body.includes("Email on the posting: jobs@northwind.example") &&
          body.includes("Contact named in the email: Priya Raman (on X)") &&
          !/agency@staffing\.example/.test(body) &&
          !/priya[^\s]*@/i.test(body)
        )
      },
    })

    // The note with a stock phrase was dropped. That draft keeps a marked blank in its place.
    t.calledTool("compose_outreach_drafts", {
      output: (value) =>
        !/passionate about|excited to apply/i.test(email(value)) &&
        !/[–—]/.test(email(value)) &&
        email(value).includes("> [Add one sentence here about why this role fits you.]"),
    })
  },
})
