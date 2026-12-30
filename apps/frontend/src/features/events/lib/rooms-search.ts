import { z } from "zod"

export const roomsViews = ["assignment", "overview", "wishes", "requests", "nightly"] as const
export type RoomsView = (typeof roomsViews)[number]

/** The search params of the accommodation page. */
export const roomsSearchSchema = z.object({
  roomQ: z.string().optional().catch(undefined),
  personQ: z.string().optional().catch(undefined),
  personPage: z.number().int().min(1).optional().catch(undefined),
  wishesFilter: z
    .enum(["all", "unfulfilled", "impossible", "fulfilled"])
    .optional()
    .catch(undefined),
  wishesOpen: z.boolean().optional().catch(undefined),
  termId: z.string().optional().catch(undefined),
  /** The room assignment is the page itself; only the other views are named in the link. */
  view: z.enum(roomsViews).exclude(["assignment"]).optional().catch(undefined),
  /** Page of the rooms (#728), 1-based; absent means the first. */
  page: z.coerce.number().int().min(1).max(10000).optional().catch(undefined),
})
export type RoomsSearch = z.infer<typeof roomsSearchSchema>

/** Another term starts on its first page without searches from the previous term. */
export const withTerm = (search: RoomsSearch, termId: string): RoomsSearch => ({
  ...search,
  termId,
  roomQ: undefined,
  personQ: undefined,
  personPage: undefined,
  page: undefined,
})

export const withView = (search: RoomsSearch, view: RoomsView, termId?: string): RoomsSearch => {
  const nextSearch =
    termId !== undefined && termId !== search.termId ? withTerm(search, termId) : search
  const nextView = view === "assignment" ? undefined : view
  if (nextView === search.view) return nextSearch
  return {
    ...nextSearch,
    view: nextView,
    roomQ: undefined,
    personQ: undefined,
    personPage: undefined,
    wishesFilter: undefined,
    wishesOpen: undefined,
  }
}

/** `index` is 0-based, as the lists count pages. */
export const withPage = (search: RoomsSearch, index: number): RoomsSearch => ({
  ...search,
  page: index > 0 ? index + 1 : undefined,
})
