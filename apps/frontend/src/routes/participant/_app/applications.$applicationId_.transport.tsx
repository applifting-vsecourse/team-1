import { createFileRoute } from "@tanstack/react-router"

import { ApplicationTransport } from "@/features/transport/components/ApplicationTransport/ApplicationTransport"

import { ParticipantApplicationDetail } from "./-ParticipantApplicationDetail"

export const Route = createFileRoute("/participant/_app/applications/$applicationId_/transport")({
  component: ApplicationTransportPage,
})

function ApplicationTransportPage() {
  const { applicationId } = Route.useParams()
  return (
    <>
      <ParticipantApplicationDetail applicationId={applicationId} />
      <ApplicationTransport applicationId={applicationId} />
    </>
  )
}
