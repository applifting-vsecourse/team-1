import { useSuspenseQuery } from "@tanstack/react-query"
import { createFileRoute, notFound } from "@tanstack/react-router"

import { Seo } from "@/components/atoms/Seo"
import { NotFoundPage } from "@/components/pages/NotFoundPage"
import { PublicLayout } from "@/components/templates/PublicLayout"
import { HTTPError } from "@/lib/api-client"

import { usePublicHeader } from "@/features/auth/hooks/usePublicHeader"
import { catalogEventQueryOptions } from "@/features/catalog/api/catalog"
import { canApply } from "@/features/catalog/lib/catalog"

import { EventPage } from "./-EventPage"

export const Route = createFileRoute("/events/$publicToken")({
  // An unknown event, or one whose application link does not work, is a 404.
  loader: async ({ context, params }) => {
    try {
      await context.queryClient.ensureQueryData(catalogEventQueryOptions(params.publicToken))
    } catch (error) {
      if (error instanceof HTTPError && error.response.status === 404) throw notFound()
      throw error
    }
  },
  notFoundComponent: NotFoundPage,
  component: CatalogEventRoute,
})

function CatalogEventRoute() {
  const publicHeader = usePublicHeader()
  const { publicToken } = Route.useParams()
  const { data: event } = useSuspenseQuery(catalogEventQueryOptions(publicToken))

  return (
    <>
      <Seo title={event.name} />
      <PublicLayout
        isFullWidth
        {...publicHeader}
        hasFullFooter
        headerContentClassName="max-w-275"
        hasBottomBar={canApply(event)}
      >
        <div className="mx-auto w-full max-w-299 px-4 pt-4 pb-8 md:px-12 md:pt-8 md:pb-12">
          <EventPage event={event} />
        </div>
      </PublicLayout>
    </>
  )
}
