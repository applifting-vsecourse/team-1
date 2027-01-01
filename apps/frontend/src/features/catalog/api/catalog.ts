import { queryOptions } from "@tanstack/react-query"
import { z } from "zod"

import { env } from "@/config/env"
import { api } from "@/lib/api-client"
import { launchRefreshInterval, publicRegistrationSchema } from "@/lib/public-registration"

/** Keys of the public catalog; `all()` is also the key of the list. */
export const catalogKeys = {
  all: () => ["public-catalog"] as const,
  event: (publicToken: string) => [...catalogKeys.all(), "event", publicToken] as const,
}

export const catalogEventSchema = z.object({
  /** Token of the application link `/apply/<publicToken>` and of the event page. */
  publicToken: z.string(),
  name: z.string(),
  organizationId: z.string(),
  organizationName: z.string(),
  location: z.string().nullable(),
  /** ISO dates of every term, by start date. */
  terms: z.array(
    z.object({ name: z.string().nullable(), startsOn: z.string(), endsOn: z.string() }),
  ),
  termCount: z.number().int(),
  /** Lowest term price, whole CZK. */
  fromPriceCzk: z.number().int().nullable(),
  isOpenForApplications: z.boolean(),
  /** The photo is loaded from `public/events/:publicToken/photo`. */
  hasPhoto: z.boolean(),
})
export type CatalogEvent = z.infer<typeof catalogEventSchema>

export const catalogSchema = z.object({
  organizations: z.array(z.object({ id: z.string(), name: z.string() })),
  events: z.array(catalogEventSchema),
})
export type Catalog = z.infer<typeof catalogSchema>

export const catalogEventDetailSchema = z.object({
  publicToken: z.string(),
  name: z.string(),
  organizationName: z.string(),
  description: z.string().nullable(),
  location: z.string().nullable(),
  contactEmail: z.string().nullable(),
  contactPhone: z.string().nullable(),
  ...publicRegistrationSchema.shape,
  registrationPaused: z.boolean().default(false),
  terms: z.array(
    z.object({
      id: z.string(),
      name: z.string().nullable(),
      startsOn: z.string(),
      endsOn: z.string(),
      priceCzk: z.number().int(),
    }),
  ),
  /** The photo is loaded from `public/events/:publicToken/photo`. */
  hasPhoto: z.boolean(),
})
export type CatalogEventDetail = z.infer<typeof catalogEventDetailSchema>

/** URL of the photo of an event page, for an `<img>`. */
export const catalogEventPhotoUrl = (publicToken: string) =>
  `${env.VITE_API_URL}/public/events/${encodeURIComponent(publicToken)}/photo`

/** Published events and their organizations: `GET /api/public/catalog`. */
export const catalogQueryOptions = () =>
  queryOptions({
    queryKey: catalogKeys.all(),
    queryFn: async (): Promise<Catalog> =>
      catalogSchema.parse(await api.get("public/catalog").json()),
  })

/** The page of an event with a working application link: `GET /api/public/events/:publicToken/page`. */
export const catalogEventQueryOptions = (publicToken: string) =>
  queryOptions({
    queryKey: catalogKeys.event(publicToken),
    refetchInterval: ({ state: { data } }) => launchRefreshInterval(data),
    queryFn: async (): Promise<CatalogEventDetail> =>
      catalogEventDetailSchema.parse(
        await api.get(`public/events/${encodeURIComponent(publicToken)}/page`).json(),
      ),
  })
