import { useQuery } from "@tanstack/react-query"

import { LoadingState } from "@/components/molecules/LoadingState"

import { applicationEditQueryOptions } from "@/features/participant/api/applicationEdit"
import { EditApplicationForm } from "@/features/participant/components/EditApplicationForm/EditApplicationForm"
import { EditLoadError } from "@/features/participant/components/EditApplicationForm/EditLoadError"

export function EditApplicationPage({ applicationId }: { applicationId: string }) {
  const query = useQuery(applicationEditQueryOptions(applicationId))
  if (query.isPending) return <LoadingState />
  const loadError = query.error ? <EditLoadError onRetry={() => void query.refetch()} /> : null
  if (!query.data) return loadError ?? <LoadingState />
  return (
    <>
      {loadError}
      <EditApplicationForm
        applicationId={applicationId}
        initial={query.data}
      />
    </>
  )
}
