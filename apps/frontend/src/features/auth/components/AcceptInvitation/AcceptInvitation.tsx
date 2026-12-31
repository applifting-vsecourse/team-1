import { useQuery } from "@tanstack/react-query"
import { useTranslation } from "react-i18next"

import { Seo } from "@/components/atoms/Seo"
import { ErrorState } from "@/components/molecules/ErrorState"
import { LoadingState } from "@/components/molecules/LoadingState"
import { AuthLayout } from "@/components/templates/AuthLayout"
import { apiErrorCode } from "@/lib/api-client"

import { invitationQueryOptions } from "@/features/auth/api/invitation"
import { InvitationForm } from "@/features/auth/components/AcceptInvitation/InvitationForm"
import { InvitationInvalid } from "@/features/auth/components/AcceptInvitation/InvitationInvalid"
import { ReturningOrganizer } from "@/features/auth/components/AcceptInvitation/ReturningOrganizer"

/** Where the link of an invitation leads: the account setup, or why there is none to do. */
export function AcceptInvitation({ token }: { token: string }) {
  const { t } = useTranslation("auth")
  const { data, error, isFetching, refetch } = useQuery({
    ...invitationQueryOptions(token),
    enabled: Boolean(token),
  })
  const isInvalid = !token || apiErrorCode(error) === "INVITATION_INVALID"

  return (
    <>
      <Seo title={t(isInvalid ? "invitation.invalidTitle" : "invitation.title")} />
      <AuthLayout>
        {isInvalid ? (
          <InvitationInvalid />
        ) : data?.existingAccount ? (
          <ReturningOrganizer
            token={token}
            {...data}
            onInvalid={() => void refetch()}
          />
        ) : data ? (
          <InvitationForm
            token={token}
            {...data}
            // The accept found it cancelled or used meanwhile: the lookup now says so.
            onInvalid={() => void refetch()}
          />
        ) : error && !isFetching ? (
          <ErrorState
            title={t("invitation.loadFailed")}
            error={error}
            onRetry={() => void refetch()}
          />
        ) : (
          <LoadingState />
        )}
      </AuthLayout>
    </>
  )
}
