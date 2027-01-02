import {
  kitchenSummary as buildKitchenSummary,
  decideOptions,
  decideSelection,
  isMealsDecided,
  KitchenPerson,
  MEAL_OPTIONS_MAX,
  mealRoster,
  namedApplicationIds,
  namedTeamMemberIds,
  OrganizerMeals,
  planMealOptionReplacement,
} from "@/modules/meals/domain/meals"

const veg = { id: "veg", name: "Vegetarian" }
const gf = { id: "gf", name: "Gluten-free" }

const person = (over: Partial<KitchenPerson>): KitchenPerson => ({
  applicationId: "a",
  firstName: "Adam",
  lastName: "Dvořák",
  email: "test@example.com",
  phone: null,
  optionIds: [],
  allergies: null,
  specialRequest: null,
  noRestrictions: false,
  lateArrival: null,
  earlyDeparture: null,
  ...over,
})
const defaults = [
  { id: "breakfast", name: null, time: "08:00" },
  { id: "lunch", name: null, time: "12:00" },
  { id: "dinner", name: null, time: "18:00" },
]
const kitchenSummary = (
  terms: Parameters<typeof buildKitchenSummary>[0],
  options: Parameters<typeof buildKitchenSummary>[1],
) => buildKitchenSummary(terms, options, defaults)

const term = (people: KitchenPerson[]) => ({
  firstMealId: null,
  lastMealId: null,
  termId: "t1",
  name: null,
  startsOn: new Date("2027-07-12"),
  endsOn: new Date("2027-07-19"),
  people,
})

describe("decideOptions", () => {
  it("trims names and keeps ids", () => {
    expect(decideOptions([{ id: "x", name: "  Vegan " }, { name: "Halal" }])).toEqual({
      kind: "ok",
      options: [
        { id: "x", name: "Vegan" },
        { id: undefined, name: "Halal" },
      ],
    })
  })

  it("refuses blank, repeated (case-insensitive) and too many options", () => {
    expect(decideOptions([{ name: "  " }]).kind).toBe("invalid")
    expect(decideOptions([{ name: "Vegan" }, { name: "vegan" }]).kind).toBe("invalid")
    const many = Array.from({ length: MEAL_OPTIONS_MAX + 1 }, (_, i) => ({ name: `o${i}` }))
    expect(decideOptions(many).kind).toBe("invalid")
  })

  it("accepts an empty list", () => {
    expect(decideOptions([])).toEqual({ kind: "ok", options: [] })
  })
})

describe("planMealOptionReplacement", () => {
  it("reports removed and renamed options and retains only identifiers offered by the event", () => {
    expect(
      planMealOptionReplacement(
        [veg, gf],
        [
          { id: veg.id, name: "Vegetarian meals" },
          { id: "unknown", name: "Halal" },
        ],
      ),
    ).toEqual({
      removedIds: [gf.id],
      changedIds: [veg.id, gf.id],
      options: [
        { id: veg.id, name: "Vegetarian meals" },
        { id: undefined, name: "Halal" },
      ],
    })
  })

  it("reports no affected selections for reorder and addition alone", () => {
    expect(planMealOptionReplacement([veg, gf], [gf, { name: "Halal" }, veg])).toMatchObject({
      removedIds: [],
      changedIds: [],
    })
  })
})

describe("decideSelection", () => {
  it("accepts offered options once and trims the allergies", () => {
    expect(
      decideSelection(
        { optionIds: ["veg", "veg"], allergies: "  peanuts ", specialRequest: " late arrival " },
        [veg, gf],
      ),
    ).toEqual({
      kind: "ok",
      optionIds: ["veg"],
      allergies: "peanuts",
      specialRequest: "late arrival",
      noRestrictions: false,
    })
  })

  it('keeps the "no restriction" confirmation only while nothing is entered', () => {
    expect(
      decideSelection({ optionIds: [], allergies: " ", specialRequest: "", noRestrictions: true }, [
        veg,
      ]),
    ).toMatchObject({ kind: "ok", noRestrictions: true })
    for (const input of [
      { optionIds: ["veg"], allergies: "", specialRequest: "" },
      { optionIds: [], allergies: "Milk", specialRequest: "" },
      { optionIds: [], allergies: "", specialRequest: "Early dinner" },
    ]) {
      expect(decideSelection({ ...input, noRestrictions: true }, [veg]).kind).toBe("invalid")
      // Entering a restriction later (without the flag) cancels the confirmation.
      expect(decideSelection(input, [veg])).toMatchObject({ kind: "ok", noRestrictions: false })
    }
  })

  it("clears empty allergies and refuses unknown options", () => {
    expect(decideSelection({ optionIds: [], allergies: "  ", specialRequest: "" }, [veg])).toEqual({
      kind: "ok",
      optionIds: [],
      allergies: null,
      specialRequest: null,
      noRestrictions: false,
    })
    expect(
      decideSelection({ optionIds: ["other"], allergies: "", specialRequest: "" }, [veg]).kind,
    ).toBe("invalid")
    expect(
      decideSelection({ optionIds: [], allergies: "", specialRequest: "x".repeat(1001) }, [veg])
        .kind,
    ).toBe("invalid")
  })
})

describe("kitchenSummary", () => {
  it("counts regular meals, overlapping options and lists allergies by name", () => {
    const [summary] = kitchenSummary(
      [
        term([
          person({ applicationId: "1" }),
          person({ applicationId: "2", optionIds: ["veg"] }),
          person({ applicationId: "3", optionIds: ["veg", "gf"], allergies: "Milk" }),
          person({ applicationId: "4", lastName: "Adamová", allergies: "Peanuts" }),
          person({ applicationId: "5", lastName: "Zelená", specialRequest: "Early dinner" }),
        ]),
      ],
      [veg, gf],
    )
    expect(summary).toMatchObject({ total: 5, regular: 3 })
    expect(summary!.options).toEqual([
      { ...veg, count: 2 },
      { ...gf, count: 1 },
    ])
    expect(summary!.allergies.map((entry) => entry.applicationId)).toEqual(["4", "3"])
    expect(summary!.specialRequests.map((entry) => entry.applicationId)).toEqual(["5"])
  })

  it("names the restrictions only in the chosen term, the first one by default", () => {
    const people = [person({ applicationId: "1", allergies: "Milk", specialRequest: "Early" })]
    const terms = [term(people), { ...term(people), termId: "t2" }]
    const named = (namedTermId?: string) =>
      buildKitchenSummary(terms, [], defaults, namedTermId).map((entry) => [
        entry.termId,
        entry.allergies.length,
        entry.specialRequests.length,
        entry.total,
      ])
    expect(named()).toEqual([
      ["t1", 1, 1, 1],
      ["t2", 0, 0, 1],
    ])
    expect(named("t2")).toEqual([
      ["t1", 0, 0, 1],
      ["t2", 1, 1, 1],
    ])
  })

  it("audits each person named in allergies or special requests once", () => {
    const [populated] = kitchenSummary(
      [
        term([
          person({ applicationId: "a", allergies: "Milk", specialRequest: "Early" }),
          person({ applicationId: "b", allergies: "Peanuts" }),
          person({ applicationId: "c", specialRequest: "Later" }),
          person({ applicationId: "unlisted" }),
        ]),
      ],
      [],
    )
    const [empty] = kitchenSummary([term([])], [])
    expect(namedApplicationIds(populated!)).toEqual(["a", "b", "c"])
    expect(namedApplicationIds(empty!)).toEqual([])
  })

  it("names the team members with a restriction by their member id, apart from the applications", () => {
    const [summary] = kitchenSummary(
      [
        term([
          person({ applicationId: "a", allergies: "Milk" }),
          person({
            applicationId: "team-m1",
            teamMemberId: "m1",
            isTeam: true,
            allergies: "Nuts",
          }),
          person({ applicationId: "team-m2", teamMemberId: "m2", isTeam: true }),
        ]),
      ],
      [],
    )
    expect(namedApplicationIds(summary!)).toEqual(["a"])
    expect(namedTeamMemberIds(summary!)).toEqual(["m1"])
  })

  it("counts participants who confirmed having no restriction or did not answer as regular meal", () => {
    const [summary] = kitchenSummary(
      [
        term([
          person({ applicationId: "1" }),
          person({ applicationId: "2", noRestrictions: true }),
          person({ applicationId: "3", optionIds: ["veg"] }),
          person({ applicationId: "4", allergies: "Milk" }),
        ]),
      ],
      [veg],
    )
    expect(summary).toMatchObject({ total: 4, regular: 3 })
  })

  it("lists participants with a later arrival or earlier departure by name without changing the term headcount", () => {
    const [summary] = kitchenSummary(
      [
        term([
          person({ applicationId: "1", lateArrival: "2027-07-13T10:30" }),
          person({ applicationId: "2", lastName: "Adamová", earlyDeparture: "2027-07-18T16:00" }),
          person({ applicationId: "3" }),
        ]),
      ],
      [veg],
    )
    expect(summary!.total).toBe(3)
    expect(summary!.regular).toBe(3)
    expect(summary!.stays).toEqual([
      expect.objectContaining({
        applicationId: "2",
        lateArrival: null,
        earlyDeparture: "2027-07-18T16:00",
      }),
      expect.objectContaining({
        applicationId: "1",
        lateArrival: "2027-07-13T10:30",
        earlyDeparture: null,
      }),
    ])
  })

  it("counts every meal between inclusive Prague wall-time boundaries", () => {
    const [summary] = kitchenSummary(
      [
        {
          ...term([
            person({}),
            person({ lateArrival: "2027-10-30T12:01", earlyDeparture: "2027-10-31T12:00" }),
            person({ lateArrival: "2027-10-31T08:00", earlyDeparture: "2027-10-31T17:59" }),
            person({ lateArrival: "2027-10-31T18:00" }),
            person({ earlyDeparture: "2027-10-30T18:00" }),
          ]),
          startsOn: new Date("2027-10-30"),
          endsOn: new Date("2027-11-01"),
        },
      ],
      [],
    )
    expect(summary!.dailyMeals.map(({ date, counts }) => ({ date, counts }))).toEqual([
      { date: "2027-10-30", counts: { breakfast: 0, lunch: 2, dinner: 3 } },
      { date: "2027-10-31", counts: { breakfast: 3, lunch: 3, dinner: 2 } },
      { date: "2027-11-01", counts: { breakfast: 2, lunch: 2, dinner: 0 } },
    ])
  })

  it("counts only lunch for a single day with no explicit stay boundaries", () => {
    const [summary] = kitchenSummary(
      [{ ...term([person({})]), endsOn: new Date("2027-07-12") }],
      [],
    )
    expect(summary!.dailyMeals).toEqual([
      {
        date: "2027-07-12",
        counts: { breakfast: 0, lunch: 1, dinner: 0 },
        combinations: [{ optionIds: [], counts: { breakfast: 0, lunch: 1, dinner: 0 } }],
      },
    ])
  })

  it("is empty for a term without confirmed participants", () => {
    const [summary] = kitchenSummary([term([])], [veg])
    expect(summary!.dailyMeals).toHaveLength(8)
    expect(summary!.dailyMeals[7]).toEqual({
      date: "2027-07-19",
      counts: { breakfast: 0, lunch: 0, dinner: 0 },
      combinations: [],
    })
    expect(summary).toMatchObject({
      total: 0,
      regular: 0,
      allergies: [],
      specialRequests: [],
      stays: [],
    })
  })
})

it("counts custom times within the configured term bounds and the participant's actual stay", () => {
  const [summary] = buildKitchenSummary(
    [
      {
        ...term([
          person({ lateArrival: "2027-07-12T08:00", earlyDeparture: "2027-07-19T13:00" }),
          person({ lateArrival: "2027-07-12T10:01", earlyDeparture: "2027-07-19T09:59" }),
        ]),
        firstMealId: "brunch",
        lastMealId: "brunch",
      },
    ],
    [],
    [
      { id: "dinner", name: null, time: "18:00" },
      { id: "brunch", name: "Brunch", time: "10:00" },
      { id: "breakfast", name: null, time: "08:00" },
    ],
  )
  expect(summary?.meals.map(({ id }) => id)).toEqual(["breakfast", "brunch", "dinner"])
  expect(summary?.dailyMeals[0]?.counts).toEqual({ breakfast: 0, brunch: 1, dinner: 2 })
  expect(summary?.dailyMeals[7]?.counts).toEqual({ breakfast: 2, brunch: 1, dinner: 0 })
})

describe("kitchenSummary combinations", () => {
  const day = (people: KitchenPerson[], options = [veg, gf], index = 1) =>
    kitchenSummary([term(people)], options)[0]!.dailyMeals[index]!
  const many = (count: number, over: Partial<KitchenPerson>) =>
    Array.from({ length: count }, (_, i) =>
      person({ ...over, applicationId: `${i}-${over.optionIds}` }),
    )

  it("counts everybody in exactly one combination (3 vegetarians, 1 gluten-free, 1 both)", () => {
    const {
      combinations,
      counts: { breakfast, lunch, dinner },
    } = day([
      ...many(3, { optionIds: ["veg"] }),
      person({ applicationId: "gf", optionIds: ["gf"] }),
      person({ applicationId: "both", optionIds: ["gf", "veg"] }),
    ])
    expect(combinations).toEqual([
      { optionIds: ["veg"], counts: { breakfast: 3, lunch: 3, dinner: 3 } },
      { optionIds: ["gf"], counts: { breakfast: 1, lunch: 1, dinner: 1 } },
      { optionIds: ["veg", "gf"], counts: { breakfast: 1, lunch: 1, dinner: 1 } },
    ])
    expect([breakfast, lunch, dinner]).toEqual([5, 5, 5])
  })

  it("puts nobody with a restriction into regular meal and lists regular meal first", () => {
    const { combinations } = day([
      person({ applicationId: "1", optionIds: ["gf"] }),
      person({ applicationId: "2" }),
      person({ applicationId: "3", noRestrictions: true }),
    ])
    expect(combinations.map(({ optionIds, counts }) => [optionIds, counts.lunch])).toEqual([
      [[], 2],
      [["gf"], 1],
    ])
  })

  it("sums combinations to the portions of every meal, counting only those present", () => {
    const [summary] = kitchenSummary(
      [
        term([
          person({ applicationId: "1" }),
          person({ applicationId: "2", optionIds: ["veg"], lateArrival: "2027-07-13T14:00" }),
          person({ applicationId: "3", optionIds: ["veg"], earlyDeparture: "2027-07-13T12:00" }),
          person({
            applicationId: "4",
            optionIds: ["gf", "veg"],
            earlyDeparture: "2027-07-13T07:59",
          }),
        ]),
      ],
      [veg, gf],
    )
    for (const entry of summary!.dailyMeals) {
      for (const meal of ["breakfast", "lunch", "dinner"] as const) {
        expect(entry.combinations.reduce((sum, c) => sum + (c.counts[meal] ?? 0), 0)).toBe(
          entry.counts[meal],
        )
      }
    }
    // 13 July: 2 arrives 14:00 (dinner only), 3 leaves at 12:00 (no dinner), 4 left before breakfast
    expect(summary!.dailyMeals[1]!.combinations).toEqual([
      { optionIds: [], counts: { breakfast: 1, lunch: 1, dinner: 1 } },
      { optionIds: ["veg"], counts: { breakfast: 1, lunch: 1, dinner: 1 } },
    ])
  })

  it("hides a combination that has 0 at every meal of the day but keeps it on other days", () => {
    const [summary] = kitchenSummary(
      [
        term([
          person({ applicationId: "1" }),
          person({ applicationId: "2", optionIds: ["gf"], earlyDeparture: "2027-07-12T12:00" }),
        ]),
      ],
      [veg, gf],
    )
    expect(summary!.dailyMeals[0]!.combinations.map((c) => c.optionIds)).toEqual([[], ["gf"]])
    expect(summary!.dailyMeals[1]!.combinations.map((c) => c.optionIds)).toEqual([[]])
  })

  it("lists only combinations that somebody in the term has, in a stable order", () => {
    const { combinations } = day([
      person({ applicationId: "1", optionIds: ["veg", "gf"] }),
      person({ applicationId: "2", optionIds: ["gf"] }),
    ])
    expect(combinations.map((c) => c.optionIds)).toEqual([["gf"], ["veg", "gf"]])
  })

  it("ignores ticked options that are no longer offered", () => {
    const { combinations } = day([person({ optionIds: ["deleted"] })])
    expect(combinations).toEqual([{ optionIds: [], counts: { breakfast: 1, lunch: 1, dinner: 1 } }])
  })
})

describe("isMealsDecided", () => {
  const base = { optionIds: [], allergies: null, specialRequest: null, noRestrictions: false }

  it("is false when nothing was entered or confirmed", () => {
    expect(isMealsDecided(base)).toBe(false)
  })

  it.each([
    ["confirmed no restriction", { noRestrictions: true }],
    ["an option", { optionIds: ["veg"] }],
    ["allergies", { allergies: "Peanuts" }],
    ["a special request", { specialRequest: "Early dinner" }],
  ])("is true with %s", (_name, over) => {
    expect(isMealsDecided({ ...base, ...over })).toBe(true)
  })
})

describe("meal roster", () => {
  const guest: OrganizerMeals = {
    applicationId: "a",
    eventName: "Camp",
    firstName: "Adam",
    lastName: "Dvořák",
    options: [veg],
    selectedOptionIds: [veg.id],
    allergies: "Milk",
    specialRequest: "Early",
    noRestrictions: false,
    editable: true,
  }
  const people = [
    guest,
    {
      ...guest,
      applicationId: "b",
      firstName: "Eva",
      selectedOptionIds: [],
      allergies: null,
      specialRequest: null,
      noRestrictions: true,
    },
  ]

  it("selects named rows by search and state while keeping counts for the term", () => {
    const filtered = mealRoster(people, " ADAM ", "restricted")
    expect(filtered).toEqual({
      counts: { all: 2, restricted: 1, missing: 0, none: 1 },
      rows: [
        {
          applicationId: "a",
          firstName: "Adam",
          lastName: "Dvořák",
          state: "restricted",
          restrictions: ["Vegetarian"],
        },
      ],
    })
    expect(mealRoster(people, "Adam", "none").rows).toEqual([])
  })
})

describe("kitchenSummary with the organizing team", () => {
  it("counts a team member and the options they tick, but never names them", () => {
    const people = [
      person({ applicationId: "a1", optionIds: ["veg"] }),
      person({
        applicationId: "team-1",
        firstName: "Jana",
        isTeam: true,
        optionIds: ["veg", "gf"],
        allergies: "Ořechy",
      }),
    ]
    const [summary] = kitchenSummary([term(people)], [veg, gf])
    expect(summary).toMatchObject({ total: 2, confirmedParticipants: 1 })
    expect(summary!.options.map(({ id, count }) => [id, count])).toEqual([
      ["veg", 2],
      ["gf", 1],
    ])
    expect(summary!.allergies).toEqual([])
    expect(namedApplicationIds(summary!)).toEqual([])
  })

  it("lists the team's restrictions apart, and only for the term on screen", () => {
    const people = [
      person({ applicationId: "a1" }),
      person({ applicationId: "team-1", firstName: "Jana", isTeam: true, optionIds: ["veg"] }),
      person({ applicationId: "team-2", firstName: "Petr", isTeam: true }),
    ]
    const [summary] = kitchenSummary([term(people)], [veg, gf])
    expect(summary!.team).toEqual([
      { id: "team-1", name: "Jana", optionIds: ["veg"], allergies: null },
    ])
    const [other] = buildKitchenSummary([term(people)], [veg, gf], defaults, "other-term")
    expect(other!.team).toEqual([])
  })
})
