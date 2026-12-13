import {
  createMemoryHistory,
  createRootRoute,
  createRoute,
  createRouter,
  lazyRouteComponent,
  RouterProvider,
} from "@tanstack/react-router"
import { cleanup, render, screen } from "@testing-library/react"
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest"

import { initChunkReload, isReloadingAfter } from "@/lib/chunk-reload"

const missingChunk = new TypeError("Importing a module script failed.")

/** Opens a page whose chunk is gone, with the real router, which decides whether to reload. */
async function openPageWithMissingChunk() {
  const root = createRootRoute()
  const page = createRoute({
    getParentRoute: () => root,
    path: "/",
    component: lazyRouteComponent(() => Promise.reject(missingChunk)),
  })
  const router = createRouter({
    routeTree: root.addChildren([page]),
    history: createMemoryHistory({ initialEntries: ["/"] }),
    defaultErrorComponent: () => <p>Error page</p>,
  })
  render(<RouterProvider router={router} />)
  await screen.findByText("Error page")
  cleanup()
}

describe("chunk reload after a deploy", () => {
  beforeEach(() => {
    sessionStorage.clear()
    // jsdom can't reload and React logs the caught error; both are expected here.
    vi.spyOn(console, "error").mockImplementation(() => undefined)
  })
  afterEach(() => {
    vi.restoreAllMocks()
  })

  it("knows the router is reloading after the first missing chunk", async () => {
    initChunkReload("build-a")
    expect(isReloadingAfter(missingChunk)).toBe(false)

    await openPageWithMissingChunk()
    expect(isReloadingAfter(missingChunk)).toBe(true)
  })

  it("doesn't reload again when the chunk is missing in the same build", async () => {
    initChunkReload("build-a")
    await openPageWithMissingChunk()

    initChunkReload("build-a")
    await openPageWithMissingChunk()
    expect(isReloadingAfter(missingChunk)).toBe(false)
  })

  it("reloads again after the next deploy", async () => {
    initChunkReload("build-a")
    await openPageWithMissingChunk()

    initChunkReload("build-b")
    expect(isReloadingAfter(missingChunk)).toBe(false)
    await openPageWithMissingChunk()
    expect(isReloadingAfter(missingChunk)).toBe(true)
  })

  it("keeps what else the tab stores", () => {
    sessionStorage.setItem("togena:applications-filters:e1", "{}")
    initChunkReload("build-a")
    expect(sessionStorage.getItem("togena:applications-filters:e1")).toBe("{}")
  })

  it("leaves other errors alone", async () => {
    initChunkReload("build-a")
    await openPageWithMissingChunk()
    expect(isReloadingAfter(new TypeError("x is undefined"))).toBe(false)
    expect(isReloadingAfter("Importing a module script failed.")).toBe(false)
  })

  it("works when sessionStorage throws, as in a private window", () => {
    vi.spyOn(window, "sessionStorage", "get").mockImplementation(() => {
      throw new DOMException("Blocked", "SecurityError")
    })
    expect(() => initChunkReload("build-a")).not.toThrow()
    expect(isReloadingAfter(missingChunk)).toBe(false)
  })
})
