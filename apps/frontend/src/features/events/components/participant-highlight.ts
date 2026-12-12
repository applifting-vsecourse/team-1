export const participantHighlightClass =
  "scroll-mt-32 bg-nav-active font-semibold shadow-[inset_3px_0_var(--nav-indicator)] motion-safe:animate-[participant-highlight_450ms_ease-out] print:bg-transparent print:font-normal print:shadow-none"

export function focusHighlightedParticipant(row: HTMLLIElement | null) {
  row?.focus({ preventScroll: true })
  row?.scrollIntoView?.({ block: "nearest" })
}
