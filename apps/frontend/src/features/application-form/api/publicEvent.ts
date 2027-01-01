import { queryOptions } from "@tanstack/react-query"
import { z } from "zod"

import { api } from "@/lib/api-client"
import { launchRefreshInterval, publicRegistrationSchema } from "@/lib/public-registration"

import { applicationFormKeys } from "@/features/application-form/api/queryKeys"

export const publicTermSchema = z.object({
  id: z.string(),
  name: z.string().nullable(),
  /** ISO date, `2027-07-04`. */
  startsOn: z.string(),
  endsOn: z.string(),
  priceCzk: z.number().int(),
})
export type PublicTerm = z.infer<typeof publicTermSchema>

export const publicEventSchema = z.object({
  name: z.string(),
  description: z.string().nullable(),
  location: z.string().nullable(),
  ...publicRegistrationSchema.shape,
  registrationPaused: z.boolean().default(false),
  terms: z.array(publicTermSchema),
})
export type PublicEvent = z.infer<typeof publicEventSchema>

/** The event behind an application link: `GET /api/public/events/:publicToken`. */
export const publicEventQueryOptions = (token: string) =>
  queryOptions({
    queryKey: applicationFormKeys.publicEvent(token),
    refetchInterval: ({ state: { data } }) => launchRefreshInterval(data),
    queryFn: async (): Promise<PublicEvent> =>
      publicEventSchema.parse(
        await api
          // The link is all an applicant has: a backend restart must not end on the error page.
          .get(`public/events/${encodeURIComponent(token)}`, {
            retry: { limit: 2, statusCodes: [500, 502, 503, 504], retryOnTimeout: true },
          })
          .json(),
      ),
  })
