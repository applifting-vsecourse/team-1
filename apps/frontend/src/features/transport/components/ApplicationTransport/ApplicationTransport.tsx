import { useEffect } from "react"
import { useQuery } from "@tanstack/react-query"
import { useLocation } from "@tanstack/react-router"
import { TriangleAlert } from "lucide-react"
import { useTranslation } from "react-i18next"

import { PendingButton } from "@/components/atoms/PendingButton"
import { Seo } from "@/components/atoms/Seo"
import { ErrorState } from "@/components/molecules/ErrorState"
import { LoadingState } from "@/components/molecules/LoadingState"
import { Alert, AlertDescription } from "@/components/ui/alert"
import { Dialog, DialogContent, DialogTitle } from "@/components/ui/dialog"
import type { ApplicationReturnSearch } from "@/lib/application-detail-link"

import {
  applicationTransportQueryOptions,
  type TransportRole,
} from "@/features/transport/api/transport"
import { useCloseTransportChoice } from "@/features/transport/components/ApplicationTransport/hooks/useCloseTransportChoice"
import { useExceededByChoice } from "@/features/transport/components/ApplicationTransport/hooks/useExceededByChoice"
import { useTransportChoices } from "@/features/transport/components/ApplicationTransport/hooks/useTransportChoices"
import { TermTransportChoice } from "@/features/transport/components/ApplicationTransport/TermTransportChoice"

// The applicant chooses, for each term, how the participant gets to the event and sees where and
// when it leaves.
// Figma (Design system v2): #402 / Výběr způsobu dopravy · https://www.figma.com/design/6MuZPIqmrziZoZwyqEKsyK/Design-system-v2?node-id=22640-39327 (360 px: node-id=22640-39416)
// Figma (Design system v2): #786 / Organizátor · Doprava účastníka · Dialog · https://www.figma.com/design/6MuZPIqmrziZoZwyqEKsyK/Design-system-v2?node-id=27488-124075
export function ApplicationTransport({
  applicationId,
  writer = "participant",
  eventId,
  ...returnSearch
}: ApplicationReturnSearch & {
  applicationId: string
  /** The organizer chooses for the participant with the same dialog (D-191); needs the event to go back. */
  writer?: TransportRole
  eventId?: string
}) {
  const { t } = useTranslation(["transport", "common"])
  const query = useQuery(applicationTransportQueryOptions(applicationId, writer))
  const capacity = useExceededByChoice(writer === "organizer", eventId)
  const termHash = useLocation({ select: (location) => (location.hash ? `#${location.hash}` : "") })
  const terms = query.data?.terms.filter((term) => term.options.length > 0) ?? []
  const linkedTerm = terms.find((term) => termHash === `#transport-${term.termId}`)?.termId
  const isMissingTerm = termHash.startsWith("#transport-") && !linkedTerm
  useEffect(() => {
    if (linkedTerm) document.getElementById(`transport-${linkedTerm}`)?.focus()
  }, [linkedTerm])
  const close = useCloseTransportChoice({
    applicationId,
    writer,
    eventId,
    returnSearch,
    termHash,
  })
  const { changes, choose, mutation } = useTransportChoices({
    applicationId,
    writer,
    eventId,
    onSaved: close,
  })

  const title = t("chooseTitle")

  return (
    <Dialog
      open
      onOpenChange={(isOpen) => {
        if (!isOpen && !mutation.isPending) void close()
      }}
    >
      <DialogContent
        aria-describedby={undefined}
        className="max-h-[calc(100dvh-3rem)] gap-5 overflow-y-auto rounded-2xl max-sm:top-6 max-sm:translate-y-0"
      >
        <Seo
          title={query.data ? t("applicationTitle", { name: query.data.participantName }) : title}
        />
        <DialogTitle className="pr-8 text-xl/8 font-semibold">{title}</DialogTitle>
        {query.isPending ? <LoadingState /> : null}
        {query.isError ? (
          <ErrorState
            title={t("loadFailed")}
            error={query.error}
            onRetry={() => void query.refetch()}
          />
        ) : null}
        {/* The organizer opens the dialog from every application, also one with nothing on offer. */}
        {query.isSuccess && terms.length === 0 ? (
          <p className="text-muted-foreground">{t("noOffer")}</p>
        ) : null}
        {isMissingTerm && terms.length > 0 ? (
          <p className="text-muted-foreground">{t("noOfferForLinkedTerm")}</p>
        ) : null}
        {terms.map((term) => {
          const value = changes[term.termId] ?? term.selectedTransportId ?? ""
          return (
            <TermTransportChoice
              key={term.termId}
              term={term}
              value={value}
              onChange={(next) => choose(term.termId, next)}
              exceededBy={capacity.exceededBy(value, term.selectedTransportId)}
              writer={writer}
              isHeadingHidden={terms.length === 1 && !isMissingTerm}
            />
          )
        })}
        {capacity.isFailed ? (
          <Alert variant="warning">
            <TriangleAlert aria-hidden />
            <AlertDescription>{t("capacityUnknown")}</AlertDescription>
          </Alert>
        ) : null}
        {mutation.isError ? (
          <ErrorState
            title={t("saveFailed")}
            error={mutation.error}
          />
        ) : null}
        {terms.length > 0 ? (
          <PendingButton
            size="lg"
            className="h-12 w-full"
            isPending={mutation.isPending}
            disabled={mutation.isPending || capacity.isLoading || Object.keys(changes).length === 0}
            onClick={() => {
              mutation.mutate()
            }}
          >
            {mutation.isPending ? t("state.saving", { ns: "common" }) : t("chooseSave")}
          </PendingButton>
        ) : null}
      </DialogContent>
    </Dialog>
  )
}
