import type { CandidateProfile, RoleNote, RolePage } from "./types"

/**
 * Sample data for evals and the local demo (POLLY_FIXTURES=1). Every person and company here is
 * made up, and every address is on a reserved example domain.
 */

export const FIXTURE_NEWSLETTER = [
  "Fwd: a16z Build: who's hiring this week",
  "",
  "---------- Forwarded message ---------",
  "From: a16z Build <build@newsletter.example>",
  "Subject: who's hiring this week",
  "",
  "Northwind Robotics is hiring a Product Design Engineer to own the design system for its fleet app.",
  "https://northwind.example/careers/product-design-engineer",
  "",
  "Larkspur Health is hiring a Founding Product Designer. DM Priya Raman if you have shipped in a regulated space.",
  "https://larkspur.example/jobs/founding-product-designer",
  "",
  "Quillon is hiring a Payroll Operations Coordinator.",
  "https://quillon.example/jobs/payroll-operations-coordinator",
  "",
  "Unsubscribe: https://newsletter.example/unsubscribe?u=123",
].join("\n")

export const FIXTURE_PROFILE: CandidateProfile = {
  name: "Sam Rivera",
  headline: "Product design engineer for AI-native tools",
  targetRole: "Product Design Engineer",
  openToRoles: ["Founding Product Designer"],
  resume: {
    currentRole: { title: "Product Design Engineer", employer: "Fieldnote" },
    pastRoleTitles: ["Product Designer", "Frontend Engineer"],
    stem: "Product design",
    strengths: ["Design systems", "React", "Prototyping", "Customer research"],
    outcomes: ["Cut onboarding time 40% at Fieldnote", "Shipped a design system used by 12 product teams"],
  },
  projects: [
    {
      title: "Fieldnote design system",
      url: "https://samrivera.example/fieldnote",
      proof: "Built and shipped the design system for a field service app",
    },
  ],
  portfolioUrl: "https://samrivera.example",
  wallet: null,
}

export const FIXTURE_PAGES: RolePage[] = [
  {
    company: "Northwind",
    url: "https://northwind.example/careers/product-design-engineer",
    title: "Product Design Engineer - Northwind Robotics",
    purpose: "careers",
    textExcerpt:
      "Northwind Robotics is hiring a Product Design Engineer to own the design system for our robot fleet app. You will prototype in React with the product design team and ship to operators every week. Questions: jobs@northwind.example.",
    hiringTitle: null,
    mailtoAddresses: ["jobs@northwind.example"],
  },
  {
    company: "Larkspur",
    url: "https://larkspur.example/jobs/founding-product-designer",
    title: "Founding Product Designer | Larkspur Health",
    purpose: "careers",
    textExcerpt:
      "Larkspur Health is hiring a Founding Product Designer. You will run customer research with clinicians and design the first version of our care planning product.",
    hiringTitle: null,
    mailtoAddresses: [],
  },
  {
    company: "Quillon",
    url: "https://quillon.example/jobs/payroll-operations-coordinator",
    title: "Payroll Operations Coordinator - Quillon",
    purpose: "careers",
    // An address on another domain is never used as a contact.
    textExcerpt:
      "Coordinate monthly payroll runs and vendor invoices for the finance group. Apply through agency@staffing.example.",
    hiringTitle: null,
    mailtoAddresses: ["agency@staffing.example"],
  },
]

export const FIXTURE_CANDIDATE_TITLE = "Product Design Engineer"

/** Notes as a live model writes them. The second one uses a stock phrase, so compose drops it. */
export const FIXTURE_NOTES: RoleNote[] = [
  {
    url: "https://northwind.example/careers/product-design-engineer",
    roleTitle: "Product Design Engineer",
    whyLine:
      "Your team is building the design system for a robot fleet app, and at Fieldnote I built and shipped the design system for our field service app.",
  },
  {
    url: "https://larkspur.example/jobs/founding-product-designer",
    roleTitle: "Founding Product Designer",
    whyLine: "I'm passionate about healthcare and excited to apply.",
  },
]
