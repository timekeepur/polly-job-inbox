import assert from "node:assert/strict"
import { test } from "node:test"
import { companyFromUrl, extractRoleLinks } from "../agent/lib/extract-links"
import { FIXTURE_NEWSLETTER } from "../agent/lib/fixtures"
import { forwardedTextFrom, inboundPrompt, isAllowlistedSender, withHtmlLinks } from "../agent/lib/inbox"
import { detectNewsletter } from "../agent/lib/newsletters"

test("the sample newsletter yields its three roles and skips the unsubscribe link", () => {
  const links = extractRoleLinks(FIXTURE_NEWSLETTER)
  assert.deepEqual(
    links.map((link) => link.company),
    ["Northwind", "Larkspur", "Quillon"],
  )
  assert.ok(links.every((link) => link.purpose === "careers"))
  assert.ok(!links.some((link) => link.url.includes("unsubscribe")))
})

test("a link is counted once, and social and private links are never fetched", () => {
  const text = [
    "https://northwind.example/careers",
    "https://northwind.example/careers/",
    "DM her: https://x.com/priya",
    "https://www.linkedin.com/in/priya",
    "http://127.0.0.1/admin",
    "https://169.254.169.254/latest/meta-data",
  ].join("\n")
  assert.deepEqual(
    extractRoleLinks(text).map((link) => link.url),
    ["https://northwind.example/careers"],
  )
})

test("a job board names the company in its path or subdomain", () => {
  assert.equal(companyFromUrl("https://jobs.ashbyhq.com/northwind/123"), "Northwind")
  assert.equal(companyFromUrl("https://jobs.lever.co/larkspur-health/abc"), "Larkspur Health")
  assert.equal(companyFromUrl("https://boards.greenhouse.io/quillon/jobs/1"), "Quillon")
  assert.equal(companyFromUrl("https://quillon.breezy.hr/p/1"), "Quillon")
  assert.equal(companyFromUrl("https://careers.northwind.example/roles"), "Northwind")
  assert.equal(companyFromUrl("https://www.northwind.co.uk/jobs"), "Northwind")
})

test("the a16z newsletter is known by name, and an unknown one is not guessed", () => {
  assert.equal(detectNewsletter({ text: FIXTURE_NEWSLETTER })?.label, "the a16z Build newsletter")
  assert.equal(detectNewsletter({ subject: "Fwd: jobs", text: "Some roles this week" }), null)
})

test("only allowlisted senders get an answer, and an empty list answers nobody", () => {
  assert.equal(isAllowlistedSender("Sam <SAM@example.com>", ["sam@example.com"]), true)
  assert.equal(isAllowlistedSender("eve@example.com", ["sam@example.com"]), false)
  assert.equal(isAllowlistedSender("sam@example.com", []), false)
  assert.equal(isAllowlistedSender(null, ["sam@example.com"]), false)
})

test("links that only the HTML part holds are added to the text", () => {
  const html = '<a href="https://northwind.example/careers?a=1&amp;b=2">Apply</a><a href="https://seen.example/">x</a>'
  const text = withHtmlLinks("Northwind is hiring. https://seen.example/", html)
  assert.ok(text.includes("https://northwind.example/careers?a=1&b=2"))
  assert.equal(text.split("https://seen.example/").length, 2)
})

test("the forwarded email can be found again inside the prompt", () => {
  const prompt = inboundPrompt({ sender: "sam@example.com", subject: "Fwd: jobs", text: "Role: https://a.example/jobs" })
  assert.equal(forwardedTextFrom(prompt), "Role: https://a.example/jobs")
  assert.equal(forwardedTextFrom("just text"), "just text")
})
