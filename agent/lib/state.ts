import { defineState } from "eve/context"
import type { CandidateProfile, RoleFitScore, RolePage } from "./types"

/**
 * What one forwarded email produces, kept in the session. Each tool reads what the one before it
 * saved, so the model never has to copy fetched pages or the resume from one tool call into the
 * next. It only supplies the judgment: one line per role.
 */
export type ScoutState = {
  /** The forwarded email, as received. Contacts are resolved from it. */
  sourceText: string
  /** The newsletter's label when it is one the agent knows, such as "the a16z Build newsletter". */
  sourceLabel: string | null
  /** Links left out to keep the run short. */
  ignoredCount: number
  pages: RolePage[]
  profile: CandidateProfile | null
  ranked: RoleFitScore[]
}

export const scout = defineState<ScoutState>("polly-job-inbox.scout", () => ({
  sourceText: "",
  sourceLabel: null,
  ignoredCount: 0,
  pages: [],
  profile: null,
  ranked: [],
}))
