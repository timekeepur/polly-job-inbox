import { defineTool } from "eve/tools"
import { z } from "zod"
import { replyCopy } from "../lib/copy"
import { loadCandidateProfile } from "../lib/profile"
import { scout } from "../lib/state"

export default defineTool({
  description:
    "Step 2. Load the person the roles are ranked against: their resume and, when they have one, their PromptHaus Skills Wallet. Takes no input. Returns what the resume says, which is the only source for anything you write about them.",
  label: { start: () => "Reading the resume" },
  inputSchema: z.object({}),
  async execute() {
    const result = await loadCandidateProfile()
    if (!result.ok) {
      const message =
        result.error === "profile_not_configured" ? replyCopy.profileMissing : `${result.message} ${replyCopy.profileMissing}`
      return { error: result.error, message }
    }

    scout.update((state) => ({ ...state, profile: result.profile }))
    const { profile } = result
    return {
      name: profile.name,
      headline: profile.headline,
      targetRole: profile.targetRole,
      resume: profile.resume,
      projects: profile.projects.map((project) => ({ title: project.title, proof: project.proof })),
      verifiedSkills: profile.wallet?.credentialLabels ?? [],
      notes: result.notes,
    }
  },
})
