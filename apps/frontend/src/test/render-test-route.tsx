import type { ReactNode } from "react"
import {
  createMemoryHistory,
  createRootRoute,
  createRoute,
  createRouter,
  RouterProvider,
} from "@tanstack/react-router"
import { render } from "@testing-library/react"

export function renderTestRoute(content: ReactNode, search = "") {
  const root = createRootRoute()
  const route = createRoute({
    getParentRoute: () => root,
    path: "/events/$eventId",
    validateSearch: (value: Record<string, unknown>) => value,
    component: () => content,
  })
  const router = createRouter({
    routeTree: root.addChildren([route]),
    history: createMemoryHistory({ initialEntries: [`/events/e1${search}`] }),
  })
  return render(<RouterProvider router={router} />)
}
