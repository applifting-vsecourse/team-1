import { QueryClient, QueryClientProvider } from "@tanstack/react-query"
import { render, screen, waitFor, within } from "@testing-library/react"
import userEvent from "@testing-library/user-event"
import { beforeEach, describe, expect, it, vi } from "vitest"

import { Organizers } from "@/features/organizers/components/Organizers"

const { get, post, remove, success, failure } = vi.hoisted(() => ({
  get: vi.fn(),
  post: vi.fn(),
  remove: vi.fn(),
  success: vi.fn(),
  failure: vi.fn(),
}))

vi.mock("@/lib/api-client", () => ({
  api: { get: () => ({ json: get }), post: () => ({ json: post }), delete: remove },
}))
vi.mock("@/lib/notify", () => ({ notify: { success, error: failure } }))

const renderPage = () =>
  render(
    <QueryClientProvider
      client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}
    >
      <Organizers
        organizationId="org"
        organizationName="Alpine Collective"
        currentUserId="me"
      />
    </QueryClientProvider>,
  )

// The table and the phone list are both in the DOM; only CSS tells them apart.
const rowOf = (text: string) =>
  within(within(screen.getByRole("table")).getByText(text).closest("tr")!)

const initialList = {
  members: [
    { userId: "me", name: "Eva Malá", email: "eva@example.com" },
    { userId: "petr", name: "Petr Novák", email: "petr@example.com" },
  ],
  invitations: [{ id: "i1", email: "jana@example.com" }],
}

describe("organizers page", () => {
  beforeEach(() => {
    vi.resetAllMocks()
    remove.mockResolvedValue(undefined)
    get.mockResolvedValue(initialList)
  })

  it("lists people with access and sent invitations, yourself with a disabled remove button", async () => {
    renderPage()

    expect(await screen.findByRole("table")).toBeInTheDocument()
    expect(screen.getByText("Alpine Collective")).toBeInTheDocument()
    expect(rowOf("Eva Malá").getByText("(you)")).toBeInTheDocument()
    expect(
      rowOf("Eva Malá").getByRole("button", { name: "You can't remove yourself: Eva Malá" }),
    ).toBeDisabled()
    expect(rowOf("Petr Novák").getByText("Active")).toBeInTheDocument()
    expect(rowOf("jana@example.com").getByText("Invitation sent")).toBeInTheDocument()
  })

  it("shows the API's refusal under the field and keeps the dialog open", async () => {
    post.mockRejectedValue(new Error("This e-mail already has a Togena account."))
    renderPage()
    await userEvent.click(screen.getByRole("button", { name: "Invite organizer" }))
    await userEvent.type(screen.getByLabelText("E-mail"), "petr@example.com")
    await userEvent.click(screen.getByRole("button", { name: "Send invitation" }))

    expect(await screen.findByRole("alert")).toHaveTextContent("already has a Togena account")
    expect(screen.getByLabelText("E-mail")).toHaveAttribute("aria-invalid", "true")
    expect(screen.getByRole("dialog")).toBeInTheDocument()
  })

  it("does not send a malformed address", async () => {
    renderPage()
    await userEvent.click(screen.getByRole("button", { name: "Invite organizer" }))
    await userEvent.type(screen.getByLabelText("E-mail"), "petr")
    await userEvent.click(screen.getByRole("button", { name: "Send invitation" }))

    expect(screen.getByRole("alert")).toBeInTheDocument()
    expect(post).not.toHaveBeenCalled()
  })

  it("closes the dialog and confirms a sent invitation with a toast", async () => {
    post.mockResolvedValue({ id: "i2", email: "ota@example.com" })
    renderPage()
    await userEvent.click(screen.getByRole("button", { name: "Invite organizer" }))
    await userEvent.type(screen.getByLabelText("E-mail"), "ota@example.com")
    await userEvent.click(screen.getByRole("button", { name: "Send invitation" }))

    await waitFor(() => expect(screen.queryByRole("dialog")).not.toBeInTheDocument())
    expect(success).toHaveBeenCalledWith("Invitation sent", "ota@example.com")
  })

  it("removes an organizer only after confirmation", async () => {
    renderPage()
    await userEvent.click(
      await screen.findByRole("button", { name: "Remove organizer: Petr Novák" }),
    )

    expect(screen.getByRole("dialog")).toHaveTextContent(
      "Petr Novák (petr@example.com) will lose access to the administration immediately.",
    )
    expect(remove).not.toHaveBeenCalled()
    await userEvent.click(screen.getByRole("button", { name: "Remove" }))

    expect(remove).toHaveBeenCalledWith("organizer/organizations/org/members/petr")
  })

  it("refreshes the organizer list when removal fails", async () => {
    remove.mockRejectedValueOnce(new Error("Organizer already removed."))
    get.mockResolvedValueOnce(initialList).mockResolvedValue({ members: [], invitations: [] })
    renderPage()
    await userEvent.click(
      await screen.findByRole("button", { name: "Remove organizer: Petr Novák" }),
    )
    await userEvent.click(screen.getByRole("button", { name: "Remove" }))

    expect(await screen.findByRole("alert")).toHaveTextContent("Organizer already removed.")
    await waitFor(() =>
      expect(screen.queryByText("Petr Novák", { exact: true })).not.toBeInTheDocument(),
    )
  })

  it("refreshes the invitation list when cancellation fails", async () => {
    remove.mockRejectedValueOnce(new Error("Invitation already cancelled."))
    get.mockResolvedValueOnce(initialList).mockResolvedValue({ members: [], invitations: [] })
    renderPage()
    await userEvent.click(
      await screen.findByRole("button", { name: "More actions: jana@example.com" }),
    )
    await userEvent.click(screen.getByRole("menuitem", { name: "Cancel invitation" }))

    await waitFor(() => expect(failure).toHaveBeenCalledWith("Invitation already cancelled."))
    expect(screen.queryByText("jana@example.com")).not.toBeInTheDocument()
  })

  it("cancels an invitation from the phone's menu", async () => {
    renderPage()
    await userEvent.click(
      await screen.findByRole("button", { name: "More actions: jana@example.com" }),
    )
    const cancel = screen.getByRole("menuitem", { name: "Cancel invitation" })
    expect(cancel.querySelector("svg")).toBeNull()
    await userEvent.click(cancel)

    await waitFor(() => expect(success).toHaveBeenCalledWith("Invitation cancelled"))
    expect(remove).toHaveBeenCalledWith("organizer/organizations/org/invitations/i1")
  })
})
