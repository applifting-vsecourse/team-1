import { QueryClient, QueryClientProvider } from "@tanstack/react-query"
import { render, screen } from "@testing-library/react"
import userEvent from "@testing-library/user-event"
import { beforeEach, describe, expect, it, vi } from "vitest"

import { i18n } from "@/i18n"
import { notify } from "@/lib/notify"

import type { SessionUser } from "@/features/auth/api/authSessionQueryOptions"
import { AccountPage } from "@/features/auth/components/AccountPage/AccountPage"

const { requestEmailChange } = vi.hoisted(() => ({ requestEmailChange: vi.fn() }))

vi.mock("@/features/auth/api/emailChange", () => ({ requestEmailChange }))
// The API client reads the `code` that its error hook put on an HTTP error.
vi.mock("@/lib/api-client", async (importOriginal) => ({
  ...(await importOriginal<object>()),
  apiErrorCode: (error: unknown) => (error as { code?: string }).code,
}))
vi.mock("@tanstack/react-router", () => ({ useBlocker: () => ({ status: "idle" }) }))
vi.mock("@/hooks/useConnectionFeedback", () => ({ useConnectionFeedback: () => undefined }))
vi.mock("@/features/auth/components/AccountPage/hooks/useEmailChangedNotice", () => ({
  useEmailChangedNotice: () => undefined,
}))
vi.mock("@/features/auth/hooks/useSession", () => ({ useSession: () => ({ user }) }))
vi.mock("@/features/auth/components/AccountPage/PreferencesCard", () => ({
  PreferencesCard: () => null,
}))

const user: SessionUser = {
  id: "u1",
  email: "eva.mala@example.cz",
  name: "Eva Malá",
  accountType: "PARTICIPANT",
  mustSetPassword: false,
  locale: "en",
}

const renderSection = () =>
  render(
    <QueryClientProvider client={new QueryClient()}>
      <AccountPage />
    </QueryClientProvider>,
  )

const send = async (address: string) => {
  await userEvent.click(screen.getByRole("button", { name: "Change e-mail" }))
  await userEvent.type(screen.getByLabelText("New e-mail *"), address)
  await userEvent.click(screen.getByRole("button", { name: "Send verification link" }))
}

describe("ChangeEmailSection", () => {
  beforeEach(async () => {
    requestEmailChange.mockReset()
    await i18n.changeLanguage("en")
  })

  it("starts as a row with the current e-mail and a quiet Change, no field", () => {
    renderSection()

    expect(screen.getByText("Sign-in e-mail")).toBeInTheDocument()
    expect(screen.getByText("eva.mala@example.cz")).toBeInTheDocument()
    expect(screen.getByRole("button", { name: "Change e-mail" })).toHaveTextContent("Change")
    expect(screen.queryByLabelText("New e-mail *")).not.toBeInTheDocument()
  })

  it("opens the form with the field and what the change does", async () => {
    renderSection()

    await userEvent.click(screen.getByRole("button", { name: "Change e-mail" }))

    expect(screen.getByLabelText("New e-mail *")).toHaveValue("")
    expect(
      screen.getByText(
        "The change takes effect only after you confirm the link sent to the new address.",
      ),
    ).toBeInTheDocument()
    expect(screen.getByRole("button", { name: "Send verification link" })).toBeInTheDocument()
  })

  it("refuses an address that is not an e-mail and sends nothing", async () => {
    renderSection()

    await send("eva.nova@")

    expect(await screen.findByText("Enter a valid e-mail address.")).toBeInTheDocument()
    expect(requestEmailChange).not.toHaveBeenCalled()
  })

  it("sends the new address and then waits for the link: old e-mail stays, the change is shown", async () => {
    requestEmailChange.mockResolvedValue(undefined)
    renderSection()

    await send("eva.nova@example.cz")

    expect(requestEmailChange).toHaveBeenCalledWith("eva.nova@example.cz")
    expect(await screen.findByText("Confirm the new address.")).toBeInTheDocument()
    expect(
      screen.getByText(
        "We sent a verification link to eva.nova@example.cz. Until you confirm, your original e-mail stays in use.",
      ),
    ).toBeInTheDocument()
    expect(screen.getByText("eva.mala@example.cz")).toBeInTheDocument()
    expect(screen.queryByRole("dialog")).not.toBeInTheDocument()
    expect(screen.queryByLabelText("New e-mail *")).not.toBeInTheDocument()
  })

  it("closes the inline panel from the waiting state", async () => {
    requestEmailChange.mockResolvedValue(undefined)
    renderSection()
    await send("eva.nova@example.cz")

    await userEvent.click(await screen.findByRole("button", { name: /^Close$/ }))

    expect(screen.queryByText("Confirm the new address.")).not.toBeInTheDocument()
    expect(screen.getByRole("button", { name: "Change e-mail" })).toBeInTheDocument()
  })

  it("resends the link and lets the user edit the submitted address", async () => {
    requestEmailChange.mockResolvedValue(undefined)
    renderSection()
    await send("eva.nova@example.cz")

    await userEvent.click(await screen.findByRole("button", { name: "Send link again" }))
    expect(await screen.findByText("We sent the link again")).toBeInTheDocument()
    expect(requestEmailChange).toHaveBeenNthCalledWith(2, "eva.nova@example.cz")

    await userEvent.click(screen.getByRole("button", { name: "Change the e-mail address" }))
    expect(screen.getByLabelText("New e-mail *")).toHaveValue("eva.nova@example.cz")
    expect(screen.getByLabelText("New e-mail *")).toHaveFocus()
  })

  it("says the address is taken when the server refuses it for belonging to an account", async () => {
    requestEmailChange.mockRejectedValue(Object.assign(new Error("x"), { code: "EMAIL_TAKEN" }))
    renderSection()

    await send("taken@example.cz")

    expect(await screen.findByText("This e-mail is already taken.")).toBeInTheDocument()
    expect(screen.queryByText("Confirm the new address.")).not.toBeInTheDocument()
  })

  it("does not show the generic error when the user edits the address after a taken one", async () => {
    requestEmailChange.mockRejectedValue(Object.assign(new Error("x"), { code: "EMAIL_TAKEN" }))
    renderSection()
    await send("taken@example.cz")
    await screen.findByText("This e-mail is already taken.")

    await userEvent.type(screen.getByLabelText("New e-mail *"), "x")

    expect(screen.queryByRole("alert")).not.toBeInTheDocument()
  })

  it("shows the generic error when sending fails for another reason", async () => {
    requestEmailChange.mockRejectedValue(new Error("down"))
    renderSection()

    await send("eva.nova@example.cz")

    expect(await screen.findByRole("alert")).toHaveTextContent(i18n.t("errors:UNKNOWN"))
    expect(screen.getByLabelText("New e-mail *")).toHaveValue("eva.nova@example.cz")
  })

  it("says the e-mail could not be sent when delivery fails", async () => {
    requestEmailChange.mockRejectedValue(
      Object.assign(new Error("x"), { code: "EMAIL_DELIVERY_FAILED" }),
    )
    renderSection()

    await send("eva.nova@example.cz")

    expect(await screen.findByRole("alert")).toHaveTextContent(
      "The verification e-mail could not be sent",
    )
  })

  it("keeps typed changes when discard is declined and clears them after confirmation", async () => {
    renderSection()
    await userEvent.click(screen.getByRole("button", { name: "Change e-mail" }))
    await userEvent.type(screen.getByLabelText("New e-mail *"), "eva.nova@example.cz")

    await userEvent.click(screen.getByRole("button", { name: "Cancel" }))
    await userEvent.click(screen.getByRole("button", { name: "Keep editing" }))
    expect(screen.getByLabelText("New e-mail *")).toHaveValue("eva.nova@example.cz")

    await userEvent.click(screen.getByRole("button", { name: "Edit full name" }))
    await userEvent.click(screen.getByRole("button", { name: "Discard changes" }))

    expect(screen.queryByLabelText("New e-mail *")).not.toBeInTheDocument()
    await userEvent.click(screen.getByRole("button", { name: "Change e-mail" }))
    expect(screen.getByLabelText("New e-mail *")).toHaveValue("")
  })

  it("reports delivery after the organizer leaves a pending email change", async () => {
    const { promise, resolve } = Promise.withResolvers<void>()
    requestEmailChange.mockReturnValue(promise)
    const success = vi.spyOn(notify, "success")
    renderSection()
    await send("eva.nova@example.cz")
    await userEvent.click(screen.getByRole("button", { name: "Edit full name" }))
    await userEvent.click(screen.getByRole("button", { name: "Discard changes" }))
    resolve()
    await vi.waitFor(() =>
      expect(success).toHaveBeenCalledWith(
        "Confirm the new address.",
        expect.stringContaining("eva.nova@example.cz"),
      ),
    )
    success.mockRestore()
  })

  it("is written in Czech with the texts of the design", async () => {
    await i18n.changeLanguage("cs")
    renderSection()

    expect(screen.getByText("Přihlašovací e-mail")).toBeInTheDocument()
    await userEvent.click(screen.getByRole("button", { name: "Změnit e-mail" }))
    expect(screen.getByLabelText("Nový e-mail *")).toBeInTheDocument()
    expect(screen.getByRole("button", { name: "Odeslat ověřovací odkaz" })).toBeInTheDocument()
    expect(screen.getByLabelText("Nový e-mail *")).toHaveAccessibleDescription(
      "Změna začne platit až po potvrzení odkazu zaslaného na novou adresu.",
    )
  })
})
