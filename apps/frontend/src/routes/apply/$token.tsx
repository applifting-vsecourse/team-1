import { useSuspenseQuery } from "@tanstack/react-query"
import { createFileRoute, notFound } from "@tanstack/react-router"
import { useTranslation } from "react-i18next"

import { Seo } from "@/components/atoms/Seo"
import { NotFoundPage } from "@/components/pages/NotFoundPage"
import { PublicLayout } from "@/components/templates/PublicLayout"
import { HTTPError } from "@/lib/api-client"
import { isAwaitingLaunch } from "@/lib/public-registration"

import { publicEventQueryOptions } from "@/features/application-form/api/publicEvent"
import { ApplicationFormContainer } from "@/features/application-form/components/ApplicationFormContainer/ApplicationFormContainer"
import { ScheduledApplication } from "@/features/application-form/components/ScheduledApplication"
import { usePublicHeader } from "@/features/auth/hooks/usePublicHeader"

export const Route = createFileRoute("/apply/$token")({
  // An unknown link — or an event that has no term or room yet — is a 404.
  loader: async ({ context, params }) => {
    try {
      await context.queryClient.ensureQueryData(publicEventQueryOptions(params.token))
    } catch (error) {
      if (error instanceof HTTPError && error.response.status === 404) throw notFound()
      throw error
    }
  },
  notFoundComponent: NotFoundPage,
  component: ApplicationFormPage,
})

function ApplicationFormPage() {
  const publicHeader = usePublicHeader()
  const { token } = Route.useParams()
  const { t } = useTranslation("applicationForm")
  const { data: event } = useSuspenseQuery(publicEventQueryOptions(token))

  return (
    <>
      <Seo title={t("form.heading", { event: event.name })} />
      <PublicLayout
        isFullWidth
        {...publicHeader}
        headerContentClassName="max-w-288"
      >
        <div className="mx-auto w-full max-w-312 px-4 py-4 md:p-12">
          {isAwaitingLaunch(event) ? (
            <ScheduledApplication event={event} />
          ) : (
            <ApplicationFormContainer
              token={token}
              event={event}
            />
          )}
        </div>
      </PublicLayout>
    </>
  )
}
