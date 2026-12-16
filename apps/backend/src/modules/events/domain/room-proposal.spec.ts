import {
  ProposalParticipant,
  ProposalRoom,
  proposeRepeatRoomAssignments,
  proposeRoomAssignments,
} from "@/modules/events/domain/room-proposal"

const room = (
  id: string,
  freeBeds: number,
  gender: ProposalRoom["gender"],
  occupants: ProposalRoom["occupants"] = [],
) => ({ id, freeBeds, gender, occupants }) satisfies ProposalRoom

let counter = 0
const person = (
  firstName: string,
  lastName: string,
  gender: ProposalParticipant["gender"],
  wishes: string[] = [],
  individualAccommodation = false,
): ProposalParticipant => ({
  applicationTermId: `${firstName}-${lastName}-${(counter += 1)}`,
  firstName,
  lastName,
  gender,
  wishes,
  individualAccommodation,
})

const roomOf = (result: ReturnType<typeof proposeRoomAssignments>, p: ProposalParticipant) =>
  result.placements.find((item) => item.applicationTermId === p.applicationTermId)?.roomId

describe("proposeRoomAssignments", () => {
  it("puts nobody into a room of the other gender or over its beds", () => {
    const girls = [
      person("Anna", "A", "FEMALE"),
      person("Beta", "B", "FEMALE"),
      person("Cora", "C", "FEMALE"),
    ]
    const boys = [person("Dan", "D", "MALE")]
    const result = proposeRoomAssignments({
      rooms: [room("f", 2, "FEMALE"), room("m", 3, "MALE")],
      participants: [...girls, ...boys],
    })
    expect(roomOf(result, boys[0]!)).toBe("m")
    expect(result.placements.filter((item) => item.roomId === "f")).toHaveLength(2)
    expect(result.unplaced).toEqual([
      { applicationTermId: girls[2]!.applicationTermId, reason: "NO_FREE_BED" },
    ])
  })

  it("leaves out people with individual accommodation", () => {
    const solo = person("Lucie", "Veselá", "FEMALE", [], true)
    const result = proposeRoomAssignments({
      rooms: [room("f", 2, "FEMALE")],
      participants: [solo],
    })
    expect(result.placements).toEqual([])
    expect(result.unplaced).toEqual([
      { applicationTermId: solo.applicationTermId, reason: "INDIVIDUAL_ACCOMMODATION" },
    ])
  })

  it.each(["FEMALE", null] as const)(
    "keeps a room with an individual accommodation request manual (gender %s)",
    (gender) => {
      const resident = person("Eva", "Černá", "FEMALE", [], true)
      const jana = person("Jana", "Nováková", "FEMALE", ["Eva Černá"])
      const zita = person("Zita", "Zelená", "FEMALE")
      const result = proposeRoomAssignments({
        rooms: [room("with-resident", 3, gender, [resident]), room("other", 1, gender)],
        participants: [jana, zita],
      })

      expect(roomOf(result, jana)).toBe("other")
      expect(result.unplaced).toEqual([
        { applicationTermId: zita.applicationTermId, reason: "NO_FREE_BED" },
      ])
      expect(result.wishes[0]).toMatchObject({
        matches: [resident.applicationTermId],
        fulfilled: false,
      })
    },
  )

  it("rooms people who wish each other together, in the room that holds them all", () => {
    const eva = person("Eva", "Černá", "FEMALE", ["Jana Nováková"])
    const jana = person("Jana", "Nováková", "FEMALE")
    const filler = person("Zita", "Z", "FEMALE")
    const result = proposeRoomAssignments({
      rooms: [room("big", 3, "FEMALE"), room("pair", 2, "FEMALE")],
      participants: [filler, eva, jana],
    })
    expect(roomOf(result, eva)).toBe(roomOf(result, jana))
    expect(result.wishes).toEqual([
      {
        applicationTermId: eva.applicationTermId,
        name: "Jana Nováková",
        matches: [jana.applicationTermId],
        fulfilled: true,
      },
    ])
  })

  it("matches names in either order, ignoring case and diacritics", () => {
    const a = person("Petr", "Šimek", "MALE", ["simek PETR"])
    const b = person("Petr", "Šimek", "MALE")
    const result = proposeRoomAssignments({ rooms: [room("m", 2, "MALE")], participants: [a, b] })
    expect(result.wishes[0]?.fulfilled).toBe(true)
  })

  it("sends a participant to the room of a wished person who already sleeps there", () => {
    const friend = person("Karel", "Dvořák", "MALE")
    const p = person("Tomáš", "Novotný", "MALE", ["Karel Dvořák"])
    const result = proposeRoomAssignments({
      rooms: [room("empty", 4, "MALE"), room("with-friend", 1, "MALE", [friend])],
      participants: [p],
    })
    expect(roomOf(result, p)).toBe("with-friend")
  })

  it("fits an unassigned pair in the occupied room before opening an exact-fit empty room", () => {
    const current = [person("Pavla", "A", "FEMALE"), person("Marie", "B", "FEMALE")]
    const jana = person("Jana", "Nováková", "FEMALE")
    const eva = person("Eva", "Černá", "FEMALE", ["Jana Nováková"])
    const result = proposeRoomAssignments({
      rooms: [room("B", 2, "FEMALE"), room("A", 5, "FEMALE", current)],
      participants: [eva, jana],
    })
    expect(result.placements).toEqual([
      { applicationTermId: eva.applicationTermId, roomId: "A" },
      { applicationTermId: jana.applicationTermId, roomId: "A" },
    ])
    expect(result.wishes[0]?.fulfilled).toBe(true)
  })

  it("opens one large room instead of several small rooms when no occupied room fits", () => {
    const participants = ["Anna", "Beta", "Cora", "Dora"].map((name) => person(name, "A", "FEMALE"))
    const result = proposeRoomAssignments({
      rooms: [room("small", 1, "FEMALE"), room("small2", 2, "FEMALE"), room("large", 4, "FEMALE")],
      participants,
    })
    expect(result.placements.map(({ roomId }) => roomId)).toEqual([
      "large",
      "large",
      "large",
      "large",
    ])
    expect(result.unplaced).toEqual([])
  })

  it("retains the tighter fit when filling the biggest room would break wishes", () => {
    const group = (names: string[], surname: string): ProposalParticipant[] =>
      names.map((name) =>
        person(
          name,
          surname,
          "FEMALE",
          names.filter((other) => other !== name).map((other) => `${other} ${surname}`),
        ),
      )
    const participants = [
      ...group(["Anna", "Beta", "Cora"], "A"),
      ...group(["Dana", "Eva"], "B"),
      ...group(["Fany", "Gita"], "C"),
    ]
    const result = proposeRoomAssignments({
      rooms: [room("small", 3, "FEMALE"), room("large", 4, "FEMALE")],
      participants,
    })
    expect(result.placements).toHaveLength(7)
    expect(result.wishes).toHaveLength(10)
    expect(result.wishes.every((wish) => wish.fulfilled)).toBe(true)
  })

  it("opens a room when putting a group into an occupied room would split a wish", () => {
    const current = person("Pavla", "A", "FEMALE")
    const jana = person("Jana", "Nováková", "FEMALE")
    const eva = person("Eva", "Černá", "FEMALE", ["Jana Nováková"])
    const result = proposeRoomAssignments({
      rooms: [room("occupied", 1, "FEMALE", [current]), room("empty", 2, "FEMALE")],
      participants: [eva, jana],
    })
    expect(roomOf(result, eva)).toBe("empty")
    expect(roomOf(result, jana)).toBe("empty")
    expect(result.wishes[0]?.fulfilled).toBe(true)
  })

  it("fills a spare bed in an occupied room after moving a pair together", () => {
    const resident = person("Marie", "Bílá", "FEMALE")
    const otherResident = person("Pavla", "Horská", "FEMALE")
    const eva = person("Eva", "Černá", "FEMALE", ["Jana Nováková"])
    const jana = person("Jana", "Nováková", "FEMALE", ["Eva Černá", "Marie Bílá"])
    const zita = person("Zita", "Zelená", "FEMALE")
    const result = proposeRoomAssignments({
      rooms: [room("A", 1, "FEMALE", [resident, otherResident]), room("B", 5, "FEMALE")],
      participants: [eva, jana, zita],
    })

    expect(roomOf(result, eva)).toBe("B")
    expect(roomOf(result, jana)).toBe("B")
    expect(roomOf(result, zita)).toBe("A")
    expect(result.wishes.filter(({ fulfilled }) => fulfilled)).toHaveLength(2)
  })

  it("revisits skipped moves after another participant moves into an occupied room", () => {
    const marie = person("Marie", "Stala", "FEMALE")
    const olga = person("Olga", "Horska", "FEMALE")
    const eva = person("Eva", "Adamova", "FEMALE", ["Olga Horska"])
    const zita = person("Zita", "Benesova", "FEMALE")
    const jana = person("Jana", "Cibulkova", "FEMALE", ["Zita Benesova", "Eva Adamova"])
    const petra = person("Petra", "Dvorakova", "FEMALE", ["Eva Adamova", "Olga Horska"])
    const result = proposeRoomAssignments({
      rooms: [
        room("A", 1, "FEMALE", [marie]),
        room("B", 3, "FEMALE"),
        room("C", 3, "FEMALE", [olga]),
      ],
      participants: [eva, zita, jana, petra],
    })

    expect(roomOf(result, zita)).toBe("A")
    expect(result.placements.some(({ roomId }) => roomId === "B")).toBe(false)
    expect(result.wishes.filter(({ fulfilled }) => fulfilled)).toHaveLength(4)
  })

  it("closes an opened room when its group fits together in another room", () => {
    const fixed = person("Fixed", "Test", "FEMALE")
    const anna = person("A", "Test", "FEMALE", ["C Test", "Fixed Test"])
    const beta = person("B", "Test", "FEMALE")
    const cora = person("C", "Test", "FEMALE", ["A Test"])
    const dora = person("D", "Test", "FEMALE")
    const result = proposeRoomAssignments({
      rooms: [
        room("occupied", 2, "FEMALE", [fixed]),
        room("small", 1, "FEMALE"),
        room("large", 5, "FEMALE"),
      ],
      participants: [anna, beta, cora, dora],
    })

    expect(roomOf(result, anna)).toBe("occupied")
    expect(roomOf(result, cora)).toBe("occupied")
    expect(roomOf(result, beta)).toBe("large")
    expect(roomOf(result, dora)).toBe("large")
    expect(result.wishes.every(({ fulfilled }) => fulfilled)).toBe(true)
  })

  it("breaks a tie in rooms opened by placing more people in the previously occupied room", () => {
    const anna = person("A", "Test", "FEMALE", ["B Test"])
    const beta = person("B", "Test", "FEMALE")
    const cora = person("C", "Test", "FEMALE", ["E Test"])
    const dora = person("D", "Test", "FEMALE", ["E Test"])
    const eva = person("E", "Test", "FEMALE", ["B Test"])
    const residents = [person("Fixed", "Test", "FEMALE")]
    const result = proposeRoomAssignments({
      rooms: [room("empty", 4, "FEMALE"), room("occupied", 4, "FEMALE", residents)],
      participants: [anna, beta, cora, dora, eva],
    })

    expect(roomOf(result, anna)).toBe("empty")
    expect(result.placements.filter(({ roomId }) => roomId === "occupied")).toHaveLength(4)
    expect(result.wishes.filter(({ fulfilled }) => fulfilled)).toHaveLength(3)
  })

  it("does not fulfil a wish across genders in gendered rooms and reports it", () => {
    const boy = person("Filip", "Horák", "MALE", ["Barbora Šimková"])
    const girl = person("Barbora", "Šimková", "FEMALE")
    const result = proposeRoomAssignments({
      rooms: [room("m", 2, "MALE"), room("f", 2, "FEMALE")],
      participants: [boy, girl],
    })
    expect(roomOf(result, boy)).toBe("m")
    expect(result.wishes).toEqual([
      {
        applicationTermId: boy.applicationTermId,
        name: "Barbora Šimková",
        matches: [girl.applicationTermId],
        fulfilled: false,
      },
    ])
  })

  it("lets any gender share a room without a gender", () => {
    const boy = person("Filip", "Horák", "MALE", ["Barbora Šimková"])
    const girl = person("Barbora", "Šimková", "FEMALE")
    const result = proposeRoomAssignments({
      rooms: [room("x", 2, null)],
      participants: [boy, girl],
    })
    expect(roomOf(result, boy)).toBe("x")
    expect(roomOf(result, girl)).toBe("x")
  })

  it("splits a group bigger than any room and keeps as many together as it can", () => {
    const group = ["A", "B", "C", "D"].map((n, i, all) =>
      person(n, "G", "MALE", [`${all[(i + 1) % all.length]} G`]),
    )
    const result = proposeRoomAssignments({
      rooms: [room("r1", 2, "MALE"), room("r2", 2, "MALE")],
      participants: group,
    })
    expect(result.placements).toHaveLength(4)
    expect(result.wishes.filter((wish) => wish.fulfilled).length).toBeGreaterThanOrEqual(2)
  })

  it("swaps people between rooms when that fulfils more wishes", () => {
    // Greedy grouping alone would leave one pair split; the swap pass fixes it.
    const a = person("Ad", "X", "MALE", ["Bo X"])
    const b = person("Bo", "X", "MALE")
    const c = person("Cy", "X", "MALE", ["Di X"])
    const d = person("Di", "X", "MALE")
    const result = proposeRoomAssignments({
      rooms: [room("r1", 2, "MALE"), room("r2", 2, "MALE")],
      participants: [a, b, c, d],
    })
    expect(result.wishes.every((wish) => wish.fulfilled)).toBe(true)
  })

  it("is deterministic and never reports a wish of someone without a bed", () => {
    const stranded = person("Zed", "Z", "MALE", ["Nobody Here"])
    const input = { rooms: [room("m", 0, "MALE")], participants: [stranded] }
    expect(proposeRoomAssignments(input)).toEqual(proposeRoomAssignments(input))
    expect(proposeRoomAssignments(input).wishes).toEqual([])
  })

  it("does not count a wish for a name nobody has", () => {
    const p = person("Zed", "Z", "MALE", ["Nobody Here"])
    const result = proposeRoomAssignments({ rooms: [room("m", 1, "MALE")], participants: [p] })
    expect(result.wishes).toEqual([
      {
        applicationTermId: p.applicationTermId,
        name: "Nobody Here",
        matches: [],
        fulfilled: false,
      },
    ])
  })
})

describe("proposeRepeatRoomAssignments", () => {
  it("leaves free beds and otherwise movable occupants in a locked room unchanged", () => {
    const jana = person("Jana", "Malá", "FEMALE", ["Eva Svobodová"])
    const eva = person("Eva", "Svobodová", "FEMALE", ["Jana Malá"])
    const rooms = [
      {
        id: "A",
        gender: "FEMALE" as const,
        freeBeds: 1,
        isLocked: true,
        occupants: [{ ...jana, isLocked: false, isConfirmed: true }],
      },
      { id: "B", gender: "FEMALE" as const, freeBeds: 2, occupants: [] },
    ]

    const proposal = proposeRepeatRoomAssignments(rooms, [eva])

    expect(proposal.placements).toEqual([{ applicationTermId: eva.applicationTermId, roomId: "B" }])
    expect(proposal.wishes.every((wish) => !wish.fulfilled)).toBe(true)
  })

  it("moves only a confirmed unlocked occupant to satisfy wishes", () => {
    const jana = person("Jana", "Malá", "FEMALE")
    const eva = person("Eva", "Svobodová", "FEMALE", ["Petra Nováková"])
    const petra = person("Petra", "Nováková", "FEMALE", ["Eva Svobodová"])
    const lucie = person("Lucie", "Veselá", "FEMALE", ["Jana Malá"])
    const pending = person("Aneta", "Dvořáková", "FEMALE")
    const occupant = (participant: ProposalParticipant, isLocked = false, isConfirmed = true) => ({
      ...participant,
      isConfirmed,
      isLocked,
    })
    const rooms = [
      {
        id: "A",
        gender: "FEMALE" as const,
        freeBeds: 0,
        occupants: [occupant(jana, true), occupant(eva)],
      },
      { id: "B", gender: "FEMALE" as const, freeBeds: 1, occupants: [occupant(petra)] },
      {
        id: "C",
        gender: "FEMALE" as const,
        freeBeds: 1,
        occupants: [occupant(pending, false, false)],
      },
    ]

    const proposal = proposeRepeatRoomAssignments(rooms, [lucie])

    expect(proposal.placements).toHaveLength(2)
    expect(proposal.placements).toEqual(
      expect.arrayContaining([
        { applicationTermId: eva.applicationTermId, roomId: "B", previousRoomId: "A" },
        { applicationTermId: lucie.applicationTermId, roomId: "A" },
      ]),
    )
    expect(proposal.wishes.every((wish) => wish.fulfilled)).toBe(true)
  })

  it("moves an unlocked roommate to fulfil a wish from a locked participant", () => {
    const jana = person("Jana", "Malá", "FEMALE", ["Eva Svobodová"])
    const eva = person("Eva", "Svobodová", "FEMALE")
    const proposal = proposeRepeatRoomAssignments(
      [
        {
          id: "A",
          gender: "FEMALE",
          freeBeds: 1,
          occupants: [{ ...jana, isLocked: true, isConfirmed: true }],
        },
        {
          id: "B",
          gender: "FEMALE",
          freeBeds: 1,
          occupants: [{ ...eva, isLocked: false, isConfirmed: true }],
        },
      ],
      [],
    )

    expect(proposal.placements).toEqual([
      { applicationTermId: eva.applicationTermId, previousRoomId: "B", roomId: "A" },
    ])
    expect(proposal.wishes).toEqual([
      {
        applicationTermId: jana.applicationTermId,
        name: "Eva Svobodová",
        matches: [eva.applicationTermId],
        fulfilled: true,
      },
    ])
  })

  it.each(["A", "B"])("avoids a swap that leaves room %s over capacity", (overfull) => {
    const occupant = (name: string, isLocked: boolean, wishes: string[] = []) => ({
      ...person(name, "Test", "FEMALE", wishes),
      isLocked,
      isConfirmed: true,
    })
    const rooms = [
      { id: "A", occupants: [occupant("Anna", true, ["Eva Test"]), occupant("Dana", false)] },
      { id: "B", occupants: [occupant("Eva", false), occupant("Hana", true)] },
    ].map((room) => ({ ...room, gender: null, freeBeds: room.id === overfull ? -1 : 0 }))
    const proposal = proposeRepeatRoomAssignments(rooms, [])
    expect(proposal.placements).toEqual([])
    expect(proposal.wishes).toMatchObject([{ fulfilled: false }])
  })

  it("prefers moving one roommate into a free bed over swapping two occupants", () => {
    const occupant = (name: string, wishes: string[] = []) => ({
      ...person(name, "Test", "FEMALE", wishes),
      isLocked: false,
      isConfirmed: true,
    })
    const eva = occupant("Eva")
    const proposal = proposeRepeatRoomAssignments(
      [
        { id: "A", gender: null, freeBeds: 1, occupants: [occupant("Anna", ["Eva Test"])] },
        { id: "B", gender: null, freeBeds: 0, occupants: [occupant("Dana"), eva] },
      ],
      [],
    )
    expect(proposal.placements).toEqual([
      { applicationTermId: eva.applicationTermId, previousRoomId: "B", roomId: "A" },
    ])
  })

  it("tries single moves for other wishes before swapping occupants", () => {
    const occupant = (
      name: string,
      gender: ProposalParticipant["gender"],
      wishes: string[] = [],
    ) => ({
      ...person(name, "Test", gender, wishes),
      isConfirmed: true,
      isLocked: false,
    })
    const petra = occupant("Petra", "FEMALE")
    const proposal = proposeRepeatRoomAssignments(
      [
        {
          id: "A",
          gender: "MALE",
          freeBeds: 0,
          occupants: [occupant("Adam", "MALE", ["Petra Test"]), occupant("Bořek", "MALE")],
        },
        {
          id: "B",
          gender: null,
          freeBeds: 1,
          occupants: [
            occupant("Cyril", "MALE", ["Petra Test"]),
            occupant("David", "MALE", ["Petra Test"]),
          ],
        },
        {
          id: "C",
          gender: null,
          freeBeds: 0,
          occupants: [petra, occupant("Emil", "MALE")],
        },
      ],
      [],
    )

    expect(proposal.placements).toEqual([
      { applicationTermId: petra.applicationTermId, previousRoomId: "C", roomId: "B" },
    ])
    expect(proposal.wishes.filter((wish) => wish.fulfilled)).toHaveLength(2)
  })

  it("returns an occupant displaced by a swap once both wishes can stay fulfilled", () => {
    const occupant = (name: string, wishes: string[] = []) => ({
      ...person(name, "Test", "FEMALE", wishes),
      isConfirmed: true,
      isLocked: false,
    })
    const anna = occupant("Anna")
    const dana = occupant("Dana")
    const flora = occupant("Flora", ["Cecilie Test"])
    const proposal = proposeRepeatRoomAssignments(
      [
        { id: "A", gender: null, freeBeds: 0, occupants: [anna] },
        {
          id: "B",
          gender: null,
          freeBeds: 0,
          occupants: [occupant("Bára"), occupant("Eva", ["Anna Test"]), flora],
        },
        { id: "C", gender: null, freeBeds: 0, occupants: [occupant("Cecilie"), dana] },
      ],
      [],
    )

    expect(proposal.placements).toEqual([
      { applicationTermId: anna.applicationTermId, previousRoomId: "A", roomId: "B" },
      { applicationTermId: dana.applicationTermId, previousRoomId: "C", roomId: "A" },
      { applicationTermId: flora.applicationTermId, previousRoomId: "B", roomId: "C" },
    ])
    expect(proposal.wishes).toMatchObject([{ fulfilled: true }, { fulfilled: true }])
  })

  it("satisfies a single wish in four full rooms with just one swap", () => {
    const names = [
      ["Anna", "Dana"],
      ["Beata", "Hana"],
      ["Cecilie", "Eva"],
      ["Flora", "Gita"],
    ]
    const rooms = names.map((pair, index) => ({
      id: String(index),
      gender: null,
      freeBeds: 0,
      occupants: pair.map((name) => ({
        ...person(name, "Test", "FEMALE", name === "Anna" ? ["Gita Test"] : []),
        isConfirmed: true,
        isLocked: false,
      })),
    }))
    const result = proposeRepeatRoomAssignments(rooms, [])
    expect(result.placements).toHaveLength(2)
    expect(result.wishes).toMatchObject([{ fulfilled: true }])
  })

  it("retains the current room when redistributing brings no improvement", () => {
    const resident = person("Eva", "Černá", "FEMALE")
    const proposal = proposeRepeatRoomAssignments(
      [
        { id: "empty", gender: "FEMALE", freeBeds: 4, occupants: [] },
        {
          id: "current",
          gender: "FEMALE",
          freeBeds: 0,
          occupants: [{ ...resident, isLocked: false, isConfirmed: true }],
        },
      ],
      [],
    )

    expect(proposal.placements).toEqual([])
  })
})
