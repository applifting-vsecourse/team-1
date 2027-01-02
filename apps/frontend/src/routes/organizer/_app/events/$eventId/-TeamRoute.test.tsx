import {
  focusManager,
  onlineManager,
  QueryClient,
  QueryClientProvider,
} from "@tanstack/react-query"
import { render, screen, waitFor, within } from "@testing-library/react"
import userEvent from "@testing-library/user-event"
import { afterEach, describe, expect, it, vi } from "vitest"

import { notify } from "@/lib/notify"
import { Route } from "@/routes/organizer/_app/events/$eventId/team"

import { teamMemberSchema } from "@/features/team/api/team"

const terms = [
  { id: "t1", name: "Letní týden", startsOn: "2027-07-03", endsOn: "2027-07-10" },
  { id: "t2", name: null, startsOn: "2027-07-17", endsOn: "2027-07-24" },
]
const jana = {
  id: "m1",
  name: "Jana Nováková",
  function: "Zdravotnice",
  email: "jana@example.cz",
  phone: "+420 777 123 456",
  gender: "FEMALE",
  hasMealRestriction: false,
  terms: [
    { termId: "t1", roomName: "101" },
    { termId: "t2", roomName: null },
  ],
}

const sent: { method: string; url: string; body: unknown }[] = []
const fetched: string[] = []

const emptyLog = { total: 0, items: [] }
const entry = (id: string, kind: string, author: string, at: string) => ({
  id,
  kind,
  subject: "MEALS",
  term: null,
  at,
  author,
})

// What the list answers; a test changes it to let another organizer's edit show on the next refresh.
let listed: unknown[] = []

function renderTeam(
  members: unknown[] = [jana],
  log: unknown = emptyLog,
  mealOptionIds: string[] = [],
) {
  listed = members
  sent.length = 0
  fetched.length = 0
  vi.spyOn(Route, "useParams").mockReturnValue({ eventId: "e1" })
  vi.spyOn(globalThis, "fetch").mockImplementation(async (input) => {
    const request = input as Request
    if (request.method !== "GET") {
      sent.push({
        method: request.method,
        url: request.url,
        body: request.body ? await request.clone().json() : null,
      })
      return request.method === "DELETE"
        ? new Response(null, { status: 204 })
        : new Response(JSON.stringify(jana), { headers: { "Content-Type": "application/json" } })
    }
    fetched.push(request.url)
    if (request.url.includes("/health-access-log")) {
      return new Response(JSON.stringify(log), { headers: { "Content-Type": "application/json" } })
    }
    if (request.url.includes("/meals")) {
      return new Response(JSON.stringify({ mealOptionIds, allergies: "Ořechy", version: "v1" }), {
        headers: { "Content-Type": "application/json" },
      })
    }
    return new Response(JSON.stringify({ terms, members: listed }), {
      headers: { "Content-Type": "application/json" },
    })
  })
  const TeamRoute = Route.options.component!
  render(
    <QueryClientProvider client={new QueryClient()}>
      <TeamRoute />
    </QueryClientProvider>,
  )
}

async function openAdd() {
  await userEvent.click(await screen.findByRole("button", { name: "Add member" }))
  return screen.findByRole("dialog", { name: "Add an organizing team member" })
}

async function openEdit() {
  await userEvent.click(await screen.findByRole("button", { name: "Edit member Jana Nováková" }))
  return screen.findByRole("dialog", { name: "Edit organizing team member" })
}

/** Switches an edited member to the second step. */
async function showMeals() {
  await userEvent.click(await screen.findByRole("button", { name: "Terms and meals" }))
}

async function fillPersonal(dialog: HTMLElement) {
  await userEvent.type(within(dialog).getByLabelText(/Full name/), "Jana Nováková")
  await userEvent.click(within(dialog).getByRole("button", { name: "Suggested functions" }))
  await userEvent.click(await screen.findByRole("button", { name: "Medic" }))
  await userEvent.type(within(dialog).getByLabelText(/Phone/), "+420777123456")
  await userEvent.click(within(dialog).getByRole("radio", { name: "Woman" }))
}

afterEach(() => {
  focusManager.setFocused(undefined)
  onlineManager.setOnline(true)
  vi.restoreAllMocks()
  vi.unstubAllGlobals()
})

describe("Organizing team section", () => {
  it("lists the members with contact, terms and the bed per term", async () => {
    renderTeam()
    const table = await screen.findByRole("table", { name: "Organizing team" })
    const row = within(table).getByRole("row", { name: /Jana Nováková/ })
    expect(within(row).getByText("Zdravotnice")).toBeInTheDocument()
    expect(within(row).getByText("jana@example.cz")).toBeInTheDocument()
    expect(within(row).getByText("Letní týden")).toBeInTheDocument()
    expect(within(row).getByText("3–10 Jul 2027")).toBeInTheDocument()
    expect(within(row).getByText("Room 101")).toBeInTheDocument()
    expect(within(row).getByText("No bed")).toBeInTheDocument()
    expect(screen.getByText("Members: 1")).toBeInTheDocument()
    expect(screen.queryByText(/paid|payment/i)).not.toBeInTheDocument()
  })

  it("shows the empty state with the add action", async () => {
    renderTeam([])
    expect(await screen.findByText("The organizing team is empty so far")).toBeInTheDocument()
    expect(screen.getByRole("button", { name: "Add member" })).toBeInTheDocument()
  })

  it("stacks the members as cards on a phone", async () => {
    vi.stubGlobal("matchMedia", (query: string) => ({
      matches: query === "(width < 48rem)",
      addEventListener: vi.fn(),
      removeEventListener: vi.fn(),
    }))
    renderTeam()
    const list = await screen.findByRole("list", { name: "Organizing team" })
    expect(within(list).getByText("Jana Nováková")).toBeInTheDocument()
    expect(screen.queryByRole("table")).not.toBeInTheDocument()
    await userEvent.click(screen.getByRole("button", { name: "Actions for member Jana Nováková" }))
    expect(await screen.findByRole("menuitem", { name: "Edit" })).toBeInTheDocument()
    expect(screen.getByRole("menuitem", { name: "Remove" })).toBeInTheDocument()
  })

  it("opens the access records of a member from the list, newest first, without the restrictions", async () => {
    renderTeam([{ ...jana, hasMealRestriction: true }], {
      total: 2,
      items: [
        entry("l2", "CHANGED", "Eva Malá", "2026-12-05T10:30:00.000Z"),
        entry("l1", "ENTERED", "Eva Malá", "2026-12-02T09:10:00.000Z"),
      ],
    })
    await userEvent.click(
      await screen.findByRole("button", { name: "Access to health data of Jana Nováková" }),
    )
    const dialog = await screen.findByRole("dialog", { name: "Access to health data" })
    expect(await within(dialog).findByText("Changed: meal restriction")).toBeInTheDocument()
    const texts = within(dialog)
      .getAllByRole("listitem")
      .map((item) => item.textContent)
    expect(texts[0]).toContain("Changed: meal restriction")
    expect(texts[1]).toContain("Entered: meal restriction")
    expect(within(dialog).getByText("Zdravotnice · Entries: 2")).toBeInTheDocument()
    expect(within(dialog).queryByText(/Ořechy/)).not.toBeInTheDocument()
    expect(fetched.some((url) => url.includes("/team-members/m1/health-access-log"))).toBe(true)
    // The cross in the corner and the button under the records both close it.
    const [, closeButton] = within(dialog).getAllByRole("button", { name: "Close" })
    await userEvent.click(closeButton!)
    await waitFor(() => expect(screen.queryByRole("dialog")).not.toBeInTheDocument())
  })

  it("shows the number of records once: in the pagination when there are several pages", async () => {
    const items = Array.from({ length: 20 }, (_, index) =>
      entry(`l${index}`, "VIEWED", "Eva Malá", "2026-12-11T09:41:00.000Z"),
    )
    renderTeam([jana], { total: 21, items })
    await userEvent.click(
      await screen.findByRole("button", { name: "Access to health data of Jana Nováková" }),
    )
    const dialog = await screen.findByRole("dialog", { name: "Access to health data" })
    expect(await within(dialog).findAllByText("Viewed: meal restriction")).toHaveLength(20)
    expect(within(dialog).getByText("1–20 / 21")).toBeInTheDocument()
    expect(within(dialog).queryByText(/Entries: 21/)).not.toBeInTheDocument()
    expect(within(dialog).getByText("Zdravotnice")).toBeInTheDocument()
  })

  it("says so when nobody has entered or viewed a member's restrictions", async () => {
    renderTeam()
    await userEvent.click(
      await screen.findByRole("button", { name: "Access to health data of Jana Nováková" }),
    )
    const dialog = await screen.findByRole("dialog", { name: "Access to health data" })
    expect(
      await within(dialog).findByText(
        "Nobody has entered or viewed a health or meal restriction yet.",
      ),
    ).toBeInTheDocument()
  })

  it("puts the access records in the member menu on a phone", async () => {
    vi.stubGlobal("matchMedia", (query: string) => ({
      matches: query === "(width < 48rem)",
      addEventListener: vi.fn(),
      removeEventListener: vi.fn(),
    }))
    renderTeam([jana], {
      total: 1,
      items: [entry("l1", "VIEWED", "Eva Malá", "2026-12-11T09:41:00.000Z")],
    })
    await userEvent.click(
      await screen.findByRole("button", { name: "Actions for member Jana Nováková" }),
    )
    await userEvent.click(await screen.findByRole("menuitem", { name: "Access to health data" }))
    const dialog = await screen.findByRole("dialog", { name: "Access to health data" })
    expect(await within(dialog).findByText("Viewed: meal restriction")).toBeInTheDocument()
    expect(within(dialog).getByText(/Eva Malá/)).toBeInTheDocument()
  })

  it("rejects a legacy list entry instead of assuming it has no restrictions", () => {
    const legacy = {
      ...jana,
      hasMealRestriction: undefined,
      mealOptionIds: [],
      allergies: "Ořechy",
    }
    expect(teamMemberSchema.safeParse(legacy).success).toBe(false)
  })

  it("reads the restrictions only when the edit dialog of a member who has them opens", async () => {
    renderTeam([{ ...jana, hasMealRestriction: true }])
    await screen.findByRole("table", { name: "Organizing team" })
    expect(fetched.some((url) => url.includes("/meals"))).toBe(false)
    await userEvent.click(screen.getByRole("button", { name: "Edit member Jana Nováková" }))
    const dialog = await screen.findByRole("dialog", { name: "Edit organizing team member" })
    await showMeals()
    expect(await within(dialog).findByDisplayValue("Ořechy")).toBeInTheDocument()
    expect(fetched.filter((url) => url.includes("/team/m1/meals"))).toHaveLength(1)
  })

  it("reads the restrictions once per opening, not again after the list is refreshed by saving", async () => {
    renderTeam([{ ...jana, hasMealRestriction: true }])
    await userEvent.click(await screen.findByRole("button", { name: "Edit member Jana Nováková" }))
    const dialog = await screen.findByRole("dialog", { name: "Edit organizing team member" })
    await showMeals()
    expect(await within(dialog).findByDisplayValue("Ořechy")).toBeInTheDocument()
    await userEvent.click(within(dialog).getByRole("button", { name: "Personal details" }))
    const phone = within(dialog).getByLabelText(/Phone/)
    await userEvent.clear(phone)
    await userEvent.type(phone, "+420 777 000 111")
    await userEvent.click(within(dialog).getByRole("button", { name: "Save" }))
    await waitFor(() => expect(screen.queryByRole("dialog")).not.toBeInTheDocument())
    expect(sent[0]).toMatchObject({
      method: "PATCH",
      body: { phone: "+420 777 000 111" },
    })
    expect(sent[0]?.body).not.toHaveProperty("allergies")
    expect(sent[0]?.body).not.toHaveProperty("mealOptionIds")
    expect(fetched.filter((url) => url.includes("/team/m1/meals"))).toHaveLength(1)

    await userEvent.click(screen.getByRole("button", { name: "Edit member Jana Nováková" }))
    await showMeals()
    await userEvent.clear(await screen.findByDisplayValue("Ořechy"))
    await userEvent.click(screen.getByRole("button", { name: "Save" }))
    await waitFor(() => expect(screen.queryByRole("dialog")).not.toBeInTheDocument())
    expect(sent[1]).toMatchObject({ body: { allergies: "", mealsVersion: "v1" } })
    expect(fetched.filter((url) => url.includes("/team/m1/meals"))).toHaveLength(2)
  })

  it("keeps what was typed when the restrictions turn up while the dialog is open", async () => {
    renderTeam()
    await userEvent.click(await screen.findByRole("button", { name: "Edit member Jana Nováková" }))
    const dialog = await screen.findByRole("dialog", { name: "Edit organizing team member" })
    const phone = within(dialog).getByLabelText(/Phone/)
    await userEvent.clear(phone)
    await userEvent.type(phone, "+420 777 000 111")
    // Another organizer entered the first allergy; the list is refreshed when the tab gets attention again.
    listed = [{ ...jana, hasMealRestriction: true }]
    focusManager.setFocused(false)
    focusManager.setFocused(true)
    await showMeals()
    expect(await within(dialog).findByDisplayValue("Ořechy")).toBeInTheDocument()
    await userEvent.click(within(dialog).getByRole("button", { name: "Personal details" }))
    expect(within(dialog).getByLabelText(/Phone/)).toHaveValue("+420 777 000 111")
  })

  it("keeps a meal option added after the list loaded when only the allergy is edited", async () => {
    renderTeam([{ ...jana, hasMealRestriction: true }], emptyLog, ["new-option"])
    await userEvent.click(await screen.findByRole("button", { name: "Edit member Jana Nováková" }))
    await showMeals()
    await userEvent.clear(await screen.findByDisplayValue("Ořechy"))
    await userEvent.click(screen.getByRole("button", { name: "Save" }))
    await waitFor(() => expect(sent).toHaveLength(1))
    expect(sent[0]?.body).toMatchObject({
      allergies: "",
      mealOptionIds: ["new-option"],
      mealsVersion: "v1",
    })
  })

  it("does not count saving the first restriction as viewing it", async () => {
    renderTeam()
    await userEvent.click(await screen.findByRole("button", { name: "Edit member Jana Nováková" }))
    await showMeals()
    await userEvent.type(screen.getByLabelText(/Allergies/), "Ořechy")
    listed = [{ ...jana, hasMealRestriction: true }]
    await userEvent.click(screen.getByRole("button", { name: "Save" }))
    await waitFor(() => expect(screen.queryByRole("dialog")).not.toBeInTheDocument())
    expect(sent[0]).toMatchObject({ body: { allergies: "Ořechy", mealsVersion: null } })
    expect(fetched.some((url) => url.includes("/meals"))).toBe(false)
  })

  it("does not authorize clearing a restriction it never loaded when saving contact details", async () => {
    renderTeam()
    await userEvent.click(await screen.findByRole("button", { name: "Edit member Jana Nováková" }))
    await userEvent.type(screen.getByLabelText(/Phone/), "9")
    await userEvent.click(screen.getByRole("button", { name: "Save" }))
    await waitFor(() => expect(screen.queryByRole("dialog")).not.toBeInTheDocument())
    expect(sent[0]?.body).toMatchObject({ mealsVersion: null })
    expect(sent[0]?.body).not.toHaveProperty("allergies")
    expect(sent[0]?.body).not.toHaveProperty("mealOptionIds")
  })

  it("keeps a draft first allergy separate from a concurrent entry on refresh", async () => {
    renderTeam()
    await userEvent.click(await screen.findByRole("button", { name: "Edit member Jana Nováková" }))
    await showMeals()
    await userEvent.type(screen.getByLabelText(/Allergies/), "Celer")
    listed = [{ ...jana, hasMealRestriction: true, name: "Jana Změněná" }]
    focusManager.setFocused(false)
    focusManager.setFocused(true)
    await screen.findByText("Jana Změněná")
    expect(screen.getByLabelText(/Allergies/)).toHaveValue("Celer")
    await userEvent.click(screen.getByRole("button", { name: "Save" }))
    await waitFor(() =>
      expect(sent[0]?.body).toMatchObject({ allergies: "Celer", mealsVersion: null }),
    )
    expect(fetched.some((url) => url.includes("/meals"))).toBe(false)
  })

  it("loads the restrictions while the first step is shown and keeps them through the steps", async () => {
    renderTeam([{ ...jana, hasMealRestriction: true }], emptyLog, ["o1"])
    const dialog = await openEdit()
    const save = within(dialog).getByRole("button", { name: "Save" })
    await waitFor(() => expect(save).toBeEnabled())
    await showMeals()
    const allergies = within(dialog).getByLabelText(/Allergies/)
    expect(allergies).toHaveValue("Ořechy")
    await userEvent.type(allergies, ", celer")
    await userEvent.click(within(dialog).getByRole("button", { name: "Personal details" }))
    await userEvent.click(within(dialog).getByRole("button", { name: "Save" }))
    await waitFor(() => expect(sent).toHaveLength(1))
    expect(sent[0]?.body).toMatchObject({
      allergies: "Ořechy, celer",
      mealOptionIds: ["o1"],
      mealsVersion: "v1",
    })
    expect(fetched.filter((url) => url.includes("/team/m1/meals"))).toHaveLength(1)
  })

  it("shows on the first step that the restrictions are loading while the member can't be saved", async () => {
    renderTeam([{ ...jana, hasMealRestriction: true }])
    const respond = vi.mocked(globalThis.fetch).getMockImplementation()!
    const { promise: loaded, resolve: finish } = Promise.withResolvers<void>()
    vi.mocked(globalThis.fetch).mockImplementation(async (input, init) => {
      if ((input as Request).url.includes("/meals")) await loaded
      return respond(input, init)
    })
    const dialog = await openEdit()
    expect(within(dialog).getByText("Step 1 of 2 · Personal details")).toBeInTheDocument()
    expect(within(dialog).getByRole("status")).toBeInTheDocument()
    expect(within(dialog).getByRole("button", { name: "Save" })).toBeDisabled()
    finish()
    await waitFor(() => expect(within(dialog).getByRole("button", { name: "Save" })).toBeEnabled())
    expect(within(dialog).queryByRole("status")).not.toBeInTheDocument()
  })

  it("says on the first step why a member whose restrictions failed to load can't be saved", async () => {
    renderTeam([{ ...jana, hasMealRestriction: true }])
    const respond = vi.mocked(globalThis.fetch).getMockImplementation()!
    let isFailing = true
    vi.mocked(globalThis.fetch).mockImplementation(async (input, init) =>
      isFailing && (input as Request).url.includes("/meals")
        ? new Response("{}", { status: 400 })
        : respond(input, init),
    )
    const dialog = await openEdit()
    const retry = await within(dialog).findByRole(
      "button",
      { name: "Try again" },
      { timeout: 10_000 },
    )
    expect(within(dialog).getByText("Step 1 of 2 · Personal details")).toBeInTheDocument()
    expect(within(dialog).getByRole("button", { name: "Save" })).toBeDisabled()
    isFailing = false
    await userEvent.click(retry)
    await waitFor(() => expect(within(dialog).getByRole("button", { name: "Save" })).toBeEnabled())
  }, 15_000)

  it("does not read anything for a member without restrictions", async () => {
    renderTeam()
    await userEvent.click(await screen.findByRole("button", { name: "Edit member Jana Nováková" }))
    await screen.findByRole("dialog", { name: "Edit organizing team member" })
    expect(fetched.some((url) => url.includes("/meals"))).toBe(false)
  })

  it("checks the personal details before the second step", async () => {
    renderTeam([])
    const dialog = await openAdd()
    expect(within(dialog).getByText("Step 1 of 2 · Personal details")).toBeInTheDocument()
    await userEvent.click(within(dialog).getByRole("button", { name: "Next" }))

    expect(await within(dialog).findByText("Enter the full name.")).toBeInTheDocument()
    expect(within(dialog).getByText("Enter the function.")).toBeInTheDocument()
    expect(within(dialog).getByText("Choose a gender.")).toBeInTheDocument()
    expect(
      within(dialog).getByText("Enter at least one contact: e-mail or phone."),
    ).toBeInTheDocument()
    expect(within(dialog).getByText("Step 1 of 2 · Personal details")).toBeInTheDocument()
    expect(within(dialog).getByLabelText(/Full name/)).toHaveFocus()
    await userEvent.type(within(dialog).getByLabelText(/Full name/), "J")
    await waitFor(() =>
      expect(within(dialog).queryByText("Enter the full name.")).not.toBeInTheDocument(),
    )
    expect(sent).toEqual([])
  })

  it("asks for a term only when the second step is confirmed", async () => {
    renderTeam([])
    const dialog = await openAdd()
    await fillPersonal(dialog)
    await userEvent.click(within(dialog).getByRole("button", { name: "Next" }))
    expect(await within(dialog).findByText("Step 2 of 2 · Terms and meals")).toBeInTheDocument()
    expect(within(dialog).queryByText("Choose at least one term.")).not.toBeInTheDocument()

    await userEvent.click(within(dialog).getByRole("button", { name: "Add member" }))
    expect(await within(dialog).findByText("Choose at least one term.")).toBeInTheDocument()
    expect(sent).toEqual([])
  })

  it("adds a member after the second step and keeps both steps when going back", async () => {
    const success = vi.spyOn(notify, "success").mockReturnValue("t")
    renderTeam([])
    const dialog = await openAdd()
    await fillPersonal(dialog)
    await userEvent.click(within(dialog).getByRole("button", { name: "Next" }))
    await userEvent.click(await within(dialog).findByRole("checkbox", { name: /Letní týden/ }))
    await userEvent.type(within(dialog).getByLabelText(/Allergies/), "Nuts")
    expect(sent).toEqual([])

    await userEvent.click(within(dialog).getByRole("button", { name: "Back" }))
    expect(within(dialog).getByLabelText(/Full name/)).toHaveValue("Jana Nováková")
    expect(within(dialog).getByLabelText(/Function/)).toHaveValue("Medic")
    expect(within(dialog).getByRole("radio", { name: "Woman" })).toBeChecked()
    await userEvent.click(within(dialog).getByRole("button", { name: "Next" }))
    expect(await within(dialog).findByRole("checkbox", { name: /Letní týden/ })).toBeChecked()
    expect(within(dialog).getByLabelText(/Allergies/)).toHaveValue("Nuts")
    await userEvent.click(within(dialog).getByRole("button", { name: "Add member" }))

    await waitFor(() => expect(sent).toHaveLength(1))
    expect(sent[0]).toMatchObject({
      method: "POST",
      body: {
        name: "Jana Nováková",
        function: "Medic",
        email: "",
        phone: "+420777123456",
        gender: "FEMALE",
        termIds: ["t1"],
        allergies: "Nuts",
      },
    })
    await waitFor(() => expect(success).toHaveBeenCalledWith("Member added."))
  })

  it("does not skip a step or save on a double click", async () => {
    renderTeam([])
    const dialog = await openAdd()
    await fillPersonal(dialog)
    await userEvent.dblClick(within(dialog).getByRole("button", { name: "Next" }))
    expect(await within(dialog).findByText("Step 2 of 2 · Terms and meals")).toBeInTheDocument()
    expect(within(dialog).queryByText("Choose at least one term.")).not.toBeInTheDocument()
    await userEvent.dblClick(within(dialog).getByRole("button", { name: "Back" }))
    expect(within(dialog).getByText("Step 1 of 2 · Personal details")).toBeInTheDocument()
  })

  it("edits a member and saves from the first step", async () => {
    renderTeam()
    const dialog = await openEdit()
    expect(within(dialog).getByLabelText(/Full name/)).toHaveValue("Jana Nováková")
    await userEvent.click(within(dialog).getByRole("button", { name: "Save" }))
    await waitFor(() => expect(sent[0]).toMatchObject({ method: "PATCH" }))
  })

  it("saves the changes of both steps from the second one", async () => {
    renderTeam()
    const dialog = await openEdit()
    await userEvent.type(within(dialog).getByLabelText(/Full name/), " ml.")
    await userEvent.click(within(dialog).getByRole("button", { name: "Terms and meals" }))
    await userEvent.click(within(dialog).getByRole("checkbox", { name: /Letní týden/ }))
    await userEvent.click(within(dialog).getByRole("button", { name: "Save" }))
    await waitFor(() =>
      expect(sent[0]).toMatchObject({
        method: "PATCH",
        body: { name: "Jana Nováková ml.", termIds: ["t2"] },
      }),
    )
  })

  it("switches to the step with the error when saving an edit", async () => {
    renderTeam()
    const dialog = await openEdit()
    await userEvent.clear(within(dialog).getByLabelText(/Full name/))
    await userEvent.click(within(dialog).getByRole("button", { name: "Terms and meals" }))
    await userEvent.click(within(dialog).getByRole("button", { name: "Save" }))
    expect(await within(dialog).findByText("Enter the full name.")).toBeInTheDocument()
    await waitFor(() => expect(within(dialog).getByLabelText(/Full name/)).toHaveFocus())

    await userEvent.type(within(dialog).getByLabelText(/Full name/), "Jana")
    await userEvent.click(within(dialog).getByRole("button", { name: "Terms and meals" }))
    for (const checkbox of within(dialog).getAllByRole("checkbox")) await userEvent.click(checkbox)
    await userEvent.click(within(dialog).getByRole("button", { name: "Personal details" }))
    await userEvent.click(within(dialog).getByRole("button", { name: "Save" }))
    expect(await within(dialog).findByText("Choose at least one term.")).toBeInTheDocument()
    expect(sent).toEqual([])
  })

  it("confirms the removal and says which bed it frees", async () => {
    renderTeam()
    await userEvent.click(
      await screen.findByRole("button", { name: "Remove member Jana Nováková" }),
    )
    const dialog = await screen.findByRole("dialog", { name: "Remove member?" })
    expect(
      within(dialog).getByText("The bed in room 101 (Letní týden) will be freed."),
    ).toBeInTheDocument()
    expect(sent).toEqual([])
    await userEvent.click(within(dialog).getByRole("button", { name: "Remove member" }))
    await waitFor(() => expect(sent[0]).toMatchObject({ method: "DELETE" }))
  })

  it("shows on both steps which room stays locked before removing a member's bed", async () => {
    renderTeam([
      {
        ...jana,
        terms: [{ ...jana.terms[0], roomId: "room-101", roomIsLocked: true }, jana.terms[1]],
      },
    ])
    const dialog = await openEdit()
    await userEvent.click(within(dialog).getByRole("button", { name: "Terms and meals" }))
    await userEvent.click(within(dialog).getByRole("checkbox", { name: /Letní týden/ }))
    expect(within(dialog).getByRole("alert")).toHaveTextContent(/101.*locked/i)
    await userEvent.click(within(dialog).getByRole("button", { name: "Personal details" }))
    expect(within(dialog).getByRole("alert")).toHaveTextContent(/101.*locked/i)
    expect(sent).toEqual([])
    await userEvent.click(within(dialog).getByRole("button", { name: "Save anyway" }))
    await waitFor(() =>
      expect(sent[0]).toMatchObject({
        method: "PATCH",
        body: { termIds: ["t2"], confirmedRoomIds: ["room-101"] },
      }),
    )
  })
})
