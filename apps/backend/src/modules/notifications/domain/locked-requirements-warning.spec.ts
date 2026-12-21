import {
  accommodationRequirementsChanged,
  mergeRequirementsChanges,
  roomWishesChanged,
  warningRecipients,
} from "./locked-requirements-warning"

describe("locked requirements warnings", () => {
  const wishes = { roommateWishesChanged: true, individualAccommodationChanged: false }
  const accommodation = { roommateWishesChanged: false, individualAccommodationChanged: true }

  it("only warns organizer accounts in the organization", () => {
    expect(
      warningRecipients([
        { id: "staff", accountType: "ORGANIZER" },
        { id: "admin", accountType: "ADMIN" },
        { id: "participant", accountType: "PARTICIPANT" },
      ]),
    ).toEqual(["staff"])
  })

  it("only flags the current change when there is no pending warning", () => {
    expect(mergeRequirementsChanges(wishes, undefined)).toEqual(wishes)
  })

  it("retains both changes until acknowledgement in either order", () => {
    const both = { roommateWishesChanged: true, individualAccommodationChanged: true }
    expect(mergeRequirementsChanges(wishes, accommodation)).toEqual(both)
    expect(mergeRequirementsChanges(accommodation, wishes)).toEqual(both)
    expect(mergeRequirementsChanges(wishes, wishes)).toEqual(wishes)
  })

  it("detects changed wishes and an explicit choice of no wishes", () => {
    const previous = { names: [], noRoomWishes: false }
    const names = { names: ["Jana Nováková"], noRoomWishes: false }
    expect(roomWishesChanged(previous, { ...previous, noRoomWishes: true })).toBe(true)
    expect(roomWishesChanged(previous, names)).toBe(true)
    expect(roomWishesChanged(names, previous)).toBe(true)
    expect(roomWishesChanged(names, { ...names, names: ["Eva Nováková"] })).toBe(true)
    expect(roomWishesChanged(names, { ...names, names: [...names.names] })).toBe(false)
  })

  it("only detects accommodation edits for the accommodation flag and note", () => {
    expect(accommodationRequirementsChanged(["firstName", "phone"])).toBe(false)
    expect(accommodationRequirementsChanged(["individualAccommodation"])).toBe(true)
    expect(accommodationRequirementsChanged(["accommodationRequest"])).toBe(true)
  })
})
