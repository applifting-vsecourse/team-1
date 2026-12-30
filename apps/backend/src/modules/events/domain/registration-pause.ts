export type RegistrationPause = {
  registrationPausedAt: Date | null
  registrationPausedByName: string | null
  registrationPauseNote: string | null
}

type PauseState = Pick<RegistrationPause, "registrationPausedAt"> & {
  registrationLaunchedAt: Date | null
}

type PauseDecision =
  { kind: "notLaunched" | "unchanged" } | { kind: "save"; pause: RegistrationPause }

export function decideRegistrationPause(
  state: PauseState,
  command: { isPaused: boolean; note?: string },
  organizerName: string | null,
  now: Date,
): PauseDecision {
  if (!state.registrationLaunchedAt) return { kind: "notLaunched" }
  if (command.isPaused === (state.registrationPausedAt !== null)) return { kind: "unchanged" }
  return {
    kind: "save",
    pause: {
      registrationPausedAt: command.isPaused ? now : null,
      registrationPausedByName: command.isPaused ? organizerName : null,
      registrationPauseNote: command.isPaused ? command.note?.trim() || null : null,
    },
  }
}
