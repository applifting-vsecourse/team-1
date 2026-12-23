import { decideRegistrationPause } from "./registration-pause"

const open = { registrationLaunchedAt: new Date("2027-01-01"), registrationPausedAt: null }
const paused = { ...open, registrationPausedAt: new Date("2027-01-02") }
const now = new Date("2027-01-03")

describe("decideRegistrationPause", () => {
  it.each([true, false])("rejects isPaused=%s before launch", (isPaused) => {
    const event = { registrationLaunchedAt: null, registrationPausedAt: null }
    expect(decideRegistrationPause(event, { isPaused }, "Eva", now)).toEqual({
      kind: "notLaunched",
    })
  })

  it.each([
    ["  Bez ubytování  ", "Bez ubytování"],
    ["   ", null],
    [undefined, null],
  ])("records the organizer and normalizes the optional note %p", (note, expected) => {
    expect(decideRegistrationPause(open, { isPaused: true, note }, "Eva", now)).toEqual({
      kind: "save",
      pause: {
        registrationPausedAt: now,
        registrationPausedByName: "Eva",
        registrationPauseNote: expected,
      },
    })
  })

  it("keeps the original pause on retry and ignores a repeated resume", () => {
    expect(decideRegistrationPause(paused, { isPaused: true, note: "Jiná" }, "Jan", now)).toEqual({
      kind: "unchanged",
    })
    expect(decideRegistrationPause(open, { isPaused: false }, "Jan", now)).toEqual({
      kind: "unchanged",
    })
  })

  it("clears every private field when resuming even if the request contains a note", () => {
    expect(decideRegistrationPause(paused, { isPaused: false, note: "Stará" }, null, now)).toEqual({
      kind: "save",
      pause: {
        registrationPausedAt: null,
        registrationPausedByName: null,
        registrationPauseNote: null,
      },
    })
  })
})
