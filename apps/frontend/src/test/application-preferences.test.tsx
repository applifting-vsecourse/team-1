import { QueryClient, QueryClientProvider } from "@tanstack/react-query"
import {
  createMemoryHistory,
  createRootRoute,
  createRoute,
  createRouter,
  RouterProvider,
} from "@tanstack/react-router"
import { act, render, screen, waitFor } from "@testing-library/react"
import userEvent from "@testing-library/user-event"
import { beforeEach, describe, expect, it, vi } from "vitest"

import { ROUTES } from "@/app/routes"
import { i18n } from "@/i18n"
import { notify } from "@/lib/notify"
import { Route as HealthRoute } from "@/routes/participant/_app/applications.$applicationId_.health"
import { Route as MealsRoute } from "@/routes/participant/_app/applications.$applicationId_.meals"

const { get, put, detail } = vi.hoisted(() => ({
  get: vi.fn(),
  put: vi.fn(),
  detail: { mealsEditable: true, navigation: Promise.resolve() },
}))
vi.mock("@/lib/api-client", async (importOriginal) => ({
  ...(await importOriginal<typeof import("@/lib/api-client")>()),
  api: { get, put },
}))
vi.mock("@/lib/notify", () => ({ notify: { success: vi.fn(), error: vi.fn() } }))
// Only the „Logistics“ links of the detail matter here: they open the dialogs.
vi.mock("@/features/participant/components/ApplicationDetail", async () => {
  const { LogisticsSection } = await import("@/features/participant/components/LogisticsSection")
  return {
    ApplicationDetail: () => (
      <LogisticsSection
        application={
          {
            id: "a1",
            terms: [],
            mealsDecided: false,
            healthDecided: false,
            mealsEditable: detail.mealsEditable,
          } as never
        }
      />
    ),
  }
})

const participant = { applicationId: "a1", eventName: "Camp", firstName: "Eva", lastName: "Malá" }

const editors = {
  meals: {
    link: /^Meals/,
    save: "Save meals",
    failure: "Could not save the meals",
    typed: "Peanuts",
    stored: {
      ...participant,
      options: [],
      selectedOptionIds: [],
      allergies: "Peanuts",
      specialRequest: null,
      noRestrictions: false,
      editable: true,
    },
    data: {
      ...participant,
      options: [],
      selectedOptionIds: [],
      allergies: null,
      specialRequest: null,
      noRestrictions: false,
      editable: true,
    },
  },
  health: {
    link: /^Health restriction/,
    save: "Save health information",
    failure: "Could not save the health restriction",
    typed: "Asthma",
    stored: {
      ...participant,
      note: "Asthma",
      noRestriction: false,
      editable: true,
      consentAt: "2026-12-03T10:00:00.000Z",
      pendingRequest: null,
    },
    data: {
      ...participant,
      note: null,
      noRestriction: false,
      editable: true,
      consentAt: null,
      pendingRequest: null,
    },
  },
}
type Editor = keyof typeof editors

async function openDialog(editor: Editor) {
  const root = createRootRoute()
  vi.spyOn(MealsRoute, "useParams").mockReturnValue({ applicationId: "a1" })
  vi.spyOn(HealthRoute, "useParams").mockReturnValue({ applicationId: "a1" })
  const { ApplicationDetail } = await import("@/features/participant/components/ApplicationDetail")
  const routes = [
    createRoute({
      getParentRoute: () => root,
      path: ROUTES.participant.application,
      // Lets a test hold a navigation to the detail while the dialog is still on screen.
      beforeLoad: () => detail.navigation,
      component: () => (
        <ApplicationDetail
          applicationId="a1"
          noRestrictionActions={{ meals: null, health: null }}
        />
      ),
    }),
    createRoute({
      getParentRoute: () => root,
      path: ROUTES.participant.applicationMeals,
      component: MealsRoute.options.component,
    }),
    createRoute({
      getParentRoute: () => root,
      path: ROUTES.participant.applicationHealth,
      component: HealthRoute.options.component,
    }),
    createRoute({
      getParentRoute: () => root,
      path: ROUTES.participant.editApplication,
      component: () => <h1>Edit application</h1>,
    }),
  ]
  const router = createRouter({
    routeTree: root.addChildren(routes),
    history: createMemoryHistory({ initialEntries: ["/participant/applications/a1"] }),
  })
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } })
  render(
    <QueryClientProvider client={client}>
      <RouterProvider router={router} />
    </QueryClientProvider>,
  )
  const user = userEvent.setup()
  await user.click(await screen.findByRole("link", { name: editors[editor].link }))
  await screen.findByRole("button", { name: editors[editor].save })
  return { user, router, client }
}

/** Saves with „no restriction“ ticked; the request stays open until the test settles it. */
async function startSaving(user: ReturnType<typeof userEvent.setup>, editor: Editor) {
  const request = Promise.withResolvers<unknown>()
  put.mockReturnValue({ json: () => request.promise })
  await user.click(screen.getByRole("checkbox", { name: /I have no .* restriction/ }))
  await user.click(screen.getByRole("button", { name: editors[editor].save }))
  await waitFor(() => expect(put).toHaveBeenCalledOnce())
  return request
}

beforeEach(async () => {
  vi.clearAllMocks()
  await i18n.changeLanguage("en")
  detail.mealsEditable = true
  detail.navigation = Promise.resolve()
  vi.spyOn(window, "scrollTo").mockImplementation(() => undefined)
  get.mockImplementation((path: string) => ({
    json: () => Promise.resolve(editors[path.endsWith("meals") ? "meals" : "health"].data),
  }))
})

describe.each(["meals", "health"] as const)("the %s dialog over the application", (editor) => {
  const { link, failure, data } = editors[editor]

  it("stays open with the typed text when the applicant taps beside it", async () => {
    const { user } = await openDialog(editor)
    const [field] = screen.getAllByRole("textbox")
    await user.type(field!, "Peanuts")
    await user.click(document.querySelector('[data-slot="dialog-overlay"]')!)
    expect(screen.getByRole("dialog")).toBeInTheDocument()
    expect(field).toHaveValue("Peanuts")
  })

  it("gives the focus back to its link after closing", async () => {
    const { user } = await openDialog(editor)
    await user.keyboard("{Escape}")
    await waitFor(() => expect(screen.getByRole("link", { name: link })).toHaveFocus())
    expect(screen.queryByRole("dialog")).not.toBeInTheDocument()
  })

  it("cannot be closed while saving, then closes and gives the focus back", async () => {
    const { user } = await openDialog(editor)
    const request = await startSaving(user, editor)
    await user.keyboard("{Escape}")
    await user.click(screen.getByRole("button", { name: "Close" }))
    expect(screen.getByRole("dialog")).toBeInTheDocument()

    act(() => request.resolve({ ...data, noRestrictions: true, noRestriction: true }))
    await waitFor(() => expect(screen.getByRole("link", { name: link })).toHaveFocus())
    expect(screen.queryByRole("dialog")).not.toBeInTheDocument()
  })

  it("shows a failed save in the dialog, without a toast", async () => {
    const { user } = await openDialog(editor)
    const request = await startSaving(user, editor)
    act(() => request.reject(new Error("Server said no")))
    expect(await screen.findByText("Server said no")).toBeVisible()
    expect(notify.error).not.toHaveBeenCalled()
  })

  it("closes after a save during which a background refetch failed", async () => {
    const { user, client } = await openDialog(editor)
    const request = await startSaving(user, editor)
    get.mockReturnValue({ json: () => Promise.reject(new Error("Offline")) })
    // Only the stored values of the form, as a refetch on window focus would.
    await act(() =>
      client.refetchQueries({ predicate: (query) => query.queryKey.includes(editor) }),
    )
    expect(
      client
        .getQueryCache()
        .findAll()
        .some((query) => query.state.error),
    ).toBe(true)
    // The query notifies its observers in a later task.
    await act(() => new Promise((resolve) => setTimeout(resolve, 20)))
    expect(screen.getAllByRole("textbox")[0]).toBeInTheDocument()

    act(() => request.resolve({ ...data, noRestrictions: true, noRestriction: true }))
    await waitFor(() => expect(screen.queryByRole("dialog")).not.toBeInTheDocument())
  })

  it("reports a late failure in the language chosen after the form was left", async () => {
    const { user, router } = await openDialog(editor)
    const request = await startSaving(user, editor)
    act(() => router.history.back())
    await waitFor(() => expect(screen.queryByRole("dialog")).not.toBeInTheDocument())
    await act(() => i18n.changeLanguage("cs"))

    act(() => request.reject(new Error("Server said no")))
    await waitFor(() =>
      expect(notify.error).toHaveBeenCalledWith(
        i18n.t(editor === "meals" ? "meals:own.saveFailed" : "health:organizerSaveFailed"),
        undefined,
      ),
    )
    expect(notify.error).not.toHaveBeenCalledWith(failure, undefined)
  })

  it("waits for the save left by browser Back before it offers the form again", async () => {
    const { user, router } = await openDialog(editor)
    const { save, typed, stored } = editors[editor]
    const request = Promise.withResolvers<unknown>()
    put.mockReturnValueOnce({ json: () => request.promise })
    await user.type(screen.getAllByRole("textbox")[0]!, typed)
    if (editor === "health") {
      await user.click(screen.getByRole("checkbox", { name: /explicitly consent/ }))
    }
    await user.click(screen.getByRole("button", { name: save }))
    await waitFor(() => expect(put).toHaveBeenCalledOnce())
    act(() => router.history.back())
    await waitFor(() => expect(screen.queryByRole("dialog")).not.toBeInTheDocument())

    await user.click(screen.getByRole("link", { name: link }))
    await screen.findByRole("dialog")
    expect(screen.queryByRole("textbox")).not.toBeInTheDocument()

    get.mockReturnValue({ json: () => Promise.resolve(stored) })
    put.mockReturnValue({ json: () => Promise.resolve(stored) })
    act(() => request.resolve(stored))
    await waitFor(() => expect(screen.getAllByRole("textbox")[0]).toHaveValue(typed))

    if (editor !== "meals") {
      return
    }
    // The next save must not delete what the first one stored.
    await user.type(screen.getAllByRole("textbox")[1]!, "No pork")
    await user.click(screen.getByRole("button", { name: save }))
    await waitFor(() => expect(put).toHaveBeenCalledTimes(2))
    expect(put.mock.lastCall?.[1]).toMatchObject({
      json: { allergies: typed, specialRequest: "No pork" },
    })
  })

  it.each(["succeeds", "fails"])(
    "does not redirect from another screen when a save left by browser Back %s",
    async (result) => {
      const { user, router, client } = await openDialog(editor)
      const request = await startSaving(user, editor)
      act(() => router.history.back())
      await waitFor(() => expect(screen.queryByRole("dialog")).not.toBeInTheDocument())
      await act(() =>
        router.navigate({
          to: ROUTES.participant.editApplication,
          params: { applicationId: "a1" },
        }),
      )

      act(() => {
        if (result === "fails") request.reject(new Error("Server said no"))
        else request.resolve({ ...data, noRestrictions: true, noRestriction: true })
      })
      await waitFor(() => expect(client.isMutating()).toBe(0))

      expect(router.state.location.pathname).toBe("/participant/applications/a1/edit")
      expect(screen.getByRole("heading", { name: "Edit application" })).toBeInTheDocument()
      if (result === "fails") {
        // An error without a known code has no text fit for the user.
        expect(notify.error).toHaveBeenCalledWith(failure, undefined)
      } else {
        expect(notify.success).toHaveBeenCalledOnce()
        expect(notify.error).not.toHaveBeenCalled()
      }
    },
  )

  it.each(["succeeds", "fails"])(
    "treats the dialog as left when a save %s before browser Back removes it",
    async (result) => {
      const { user, router, client } = await openDialog(editor)
      const request = await startSaving(user, editor)
      const navigation = Promise.withResolvers<void>()
      detail.navigation = navigation.promise
      const navigate = vi.spyOn(router, "navigate")
      act(() => router.history.back())

      act(() => {
        if (result === "fails") request.reject(new Error("Request failed with status code 502"))
        else request.resolve({ ...data, noRestrictions: true, noRestriction: true })
      })
      await waitFor(() => expect(client.isMutating()).toBe(0))

      expect(screen.getByRole("dialog")).toBeInTheDocument()
      expect(navigate).not.toHaveBeenCalled()
      if (result === "fails") {
        expect(notify.error).toHaveBeenCalledWith(failure, undefined)
      } else {
        expect(notify.error).not.toHaveBeenCalled()
      }

      act(() => navigation.resolve())
      await waitFor(() => expect(screen.queryByRole("dialog")).not.toBeInTheDocument())
    },
  )
})

describe("the meals dialog opened from the health dialog", () => {
  it.each([
    { isMealsEditable: true, link: /^Meals/ },
    // Meals that can no longer be changed have no link: the health one keeps the focus.
    { isMealsEditable: false, link: /^Health restriction/ },
  ])(
    "does not lose the focus on closing (meals editable: $isMealsEditable)",
    async ({ isMealsEditable, link }) => {
      detail.mealsEditable = isMealsEditable
      const { user } = await openDialog("health")
      await user.click(screen.getByRole("link", { name: "Go to meals" }))
      await screen.findByRole("button", { name: "Save meals" })
      await user.keyboard("{Escape}")
      await waitFor(() => expect(screen.getByRole("link", { name: link })).toHaveFocus())
    },
  )
})
