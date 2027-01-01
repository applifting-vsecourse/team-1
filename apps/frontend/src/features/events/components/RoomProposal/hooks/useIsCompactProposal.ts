import { useSyncExternalStore } from "react"

const compactProposal = () => window.matchMedia?.("(width < 48rem), (hover: none)")

function subscribeToProposalViewport(onChange: () => void) {
  const media = compactProposal()
  media?.addEventListener("change", onChange)
  return () => media?.removeEventListener("change", onChange)
}

const isCompactProposal = () => compactProposal()?.matches ?? false

/** True on a narrow or touch screen, where a hint opens by a tap instead of a hover. */
export const useIsCompactProposal = (): boolean =>
  useSyncExternalStore(subscribeToProposalViewport, isCompactProposal)
