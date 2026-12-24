import { onlineManager, QueryClient, QueryClientProvider } from "@tanstack/react-query"
import { render, screen, waitFor, within } from "@testing-library/react"
import userEvent from "@testing-library/user-event"
import { afterEach, describe, expect, it, vi } from "vitest"

import { notify } from "@/lib/notify"
import { Route } from "@/routes/organizer/_app/events/$eventId/team"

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
  terms: [
    { termId: "t1", roomName: "101" },
    { termId: "t2", roomName: null },
  ],
}

const sent: { method: string; url: string; body: unknown }[] = []

function renderTeam(members: unknown[] = [jana]) {
  sent.length = 0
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
    return new Response(JSON.stringify({ terms, members }), {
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

afterEach(() => {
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

  it("explains what is missing and sends nothing until the form is valid", async () => {
    renderTeam([])
    await userEvent.click(await screen.findByRole("button", { name: "Add member" }))
    const dialog = await screen.findByRole("dialog", { name: "Add an organizing team member" })
    await userEvent.click(within(dialog).getByRole("button", { name: "Add member" }))
    expect(await within(dialog).findByText("Enter the full name.")).toBeInTheDocument()
    expect(within(dialog).getByText("Choose at least one term.")).toBeInTheDocument()
    expect(
      within(dialog).getByText("Enter at least one contact: e-mail or phone."),
    ).toBeInTheDocument()
    expect(sent).toEqual([])
  })

  it("adds a member with a suggested function and the chosen term", async () => {
    const success = vi.spyOn(notify, "success").mockReturnValue("t")
    renderTeam([])
    await userEvent.click(await screen.findByRole("button", { name: "Add member" }))
    const dialog = await screen.findByRole("dialog")
    await userEvent.type(within(dialog).getByLabelText(/Full name/), "Jana Nováková")
    await userEvent.click(within(dialog).getByRole("button", { name: "Suggested functions" }))
    await userEvent.click(await screen.findByRole("button", { name: "Medic" }))
    await userEvent.type(within(dialog).getByLabelText(/Phone/), "+420777123456")
    await userEvent.click(within(dialog).getByRole("radio", { name: "Woman" }))
    await userEvent.click(within(dialog).getByRole("checkbox", { name: /Letní týden/ }))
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
      },
    })
    await waitFor(() => expect(success).toHaveBeenCalledWith("Member added."))
  })

  it("edits a member in the same dialog", async () => {
    renderTeam()
    await userEvent.click(await screen.findByRole("button", { name: "Edit member Jana Nováková" }))
    const dialog = await screen.findByRole("dialog", { name: "Edit organizing team member" })
    expect(within(dialog).getByLabelText(/Full name/)).toHaveValue("Jana Nováková")
    await userEvent.click(within(dialog).getByRole("button", { name: "Save" }))
    await waitFor(() => expect(sent[0]).toMatchObject({ method: "PATCH" }))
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

  it("shows which room stays locked before removing a member's bed", async () => {
    renderTeam([
      {
        ...jana,
        terms: [{ ...jana.terms[0], roomId: "room-101", roomIsLocked: true }, jana.terms[1]],
      },
    ])
    await userEvent.click(await screen.findByRole("button", { name: "Edit member Jana Nováková" }))
    const dialog = await screen.findByRole("dialog", { name: "Edit organizing team member" })
    await userEvent.click(within(dialog).getByRole("checkbox", { name: /Letní týden/ }))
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
