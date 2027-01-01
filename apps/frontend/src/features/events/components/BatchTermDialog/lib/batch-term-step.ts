export type BatchTermStep = "setup" | "review" | "launch"

/** The steps of the dialog: a series is reviewed first, the launch moves only when needed. */
export function batchTermSteps(
  kind: "series" | "duplicate" | "price",
  isLaunchNeeded: boolean,
): BatchTermStep[] {
  return [
    "setup",
    ...(kind === "series" ? (["review"] as const) : []),
    ...(kind !== "price" && isLaunchNeeded ? (["launch"] as const) : []),
  ]
}
