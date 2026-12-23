/** The functions the dialog suggests; the field stays free text, so any other is allowed. */
export const SUGGESTED_FUNCTIONS = ["leader", "cook", "medic"] as const
export type SuggestedFunction = (typeof SUGGESTED_FUNCTIONS)[number]
