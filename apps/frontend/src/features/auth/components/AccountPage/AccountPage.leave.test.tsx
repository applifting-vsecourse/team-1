import { QueryClient, QueryClientProvider } from "@tanstack/react-query"
import {
  createMemoryHistory,
  createRootRoute,
  createRoute,
  createRouter,
  RouterProvider,
} from "@tanstack/react-router"
import { act, render, screen } from "@testing-library/react"
import userEvent from "@testing-library/user-event"
import { beforeEach, describe, expect, it, vi } from "vitest"

import { i18n } from "@/i18n"

import type { SessionUser } from "@/features/auth/api/authSessionQueryOptions"
import { AccountPage } from "@/features/auth/components/AccountPage/AccountPage"

const user: SessionUser = {
  id: "u1",
  email: "eva.mala@example.cz",
  name: "Eva Malá",
  accountType: "PARTICIPANT",
  mustSetPassword: false,
  locale: "en",
}

// The router is real here: the other tests of this page mock `useBlocker` away.
vi.mock("@/hooks/useConnectionFeedback", () => ({ useConnectionFeedback: () => undefined }))
vi.mock("@/features/auth/components/AccountPage/hooks/useEmailChangedNotice", () => ({
  useEmailChangedNotice: () => undefined,
}))
vi.mock("@/features/auth/hooks/useSession", () => ({ useSession: () => ({ user }) }))
vi.mock("@/features/auth/components/AccountPage/PreferencesCard", () => ({
  PreferencesCard: () => null,
}))

async function leaveWithTypedEmail() {
  const root = createRootRoute()
  const account = createRoute({ getParentRoute: () => root, path: "/", component: AccountPage })
  const other = createRoute({
    getParentRoute: () => root,
    path: "/other",
    component: () => <p>Other page</p>,
  })
  const router = createRouter({
    routeTree: root.addChildren([account, other]),
    history: createMemoryHistory({ initialEntries: ["/"] }),
  })
  render(
    <QueryClientProvider client={new QueryClient()}>
      <RouterProvider router={router} />
    </QueryClientProvider>,
  )
  const actions = userEvent.setup()
  await actions.click(await screen.findByRole("button", { name: "Change e-mail" }))
  await actions.type(screen.getByLabelText("New e-mail *"), "new@example.cz")
  act(() => router.history.push("/other"))
  expect(await screen.findByRole("dialog", { name: "Discard changes?" })).toBeVisible()
  return { router, actions }
}

describe("leaving account settings with a typed e-mail", () => {
  beforeEach(async () => {
    await i18n.changeLanguage("en")
  })

  it("asks first and keeps the address if the user stays", async () => {
    const { router, actions } = await leaveWithTypedEmail()

    await actions.click(screen.getByRole("button", { name: "Keep editing" }))

    expect(router.history.location.pathname).toBe("/")
    expect(screen.getByLabelText("New e-mail *")).toHaveValue("new@example.cz")
  })

  it("leaves after the changes are discarded", async () => {
    const { actions } = await leaveWithTypedEmail()

    await actions.click(screen.getByRole("button", { name: "Discard changes" }))

    expect(await screen.findByText("Other page")).toBeVisible()
  })
})
