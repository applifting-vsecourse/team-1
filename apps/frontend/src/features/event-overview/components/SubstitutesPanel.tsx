import { useState } from "react"
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query"
import { Link } from "@tanstack/react-router"
import { useTranslation } from "react-i18next"

import { PendingButton } from "@/components/atoms/PendingButton"
import { Alert, AlertDescription } from "@/components/ui/alert"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table"
import { apiErrorCode } from "@/lib/api-client"
import { useApplicationListLink } from "@/lib/application-detail-link"
import { formatDate, formatDateRange, formatDateTime } from "@/lib/date"
import { useEventModules } from "@/lib/event-modules"
import { formatCzk } from "@/lib/money"

import type { TermOccupancy } from "@/features/event-overview/api/occupancy"
import { overviewKeys } from "@/features/event-overview/api/queryKeys"
import {
  confirmSubstitute,
  substitutesQueryOptions,
  type Substitute,
  type SubstituteList,
} from "@/features/event-overview/api/substitutes"
import { BulkActionDialog } from "@/features/event-overview/components/BulkActionDialog"

export type SubstituteTerm = { id: string; startsOn: string; endsOn: string }
/** The bed is taken meanwhile: what the "bed already taken" screen needs to say. */
export type SubstituteTaken = { name: string; range: string; beds: string }

type BedKind = "Male" | "Female" | "Shared"
const bedKind = (list: SubstituteList, gender: Substitute["gender"]): BedKind =>
  list.roomMode === "SHARED" ? "Shared" : gender === "MALE" ? "Male" : "Female"

// Shown above the waitlist of one term when a bed is free, in both evaluation modes: the
// automatic mode fills the beds an action freed, a bed a bigger capacity made is the organizer's.
// The list looks like the applications list (table, cards on mobile), without its filters.
// Figma (Design system v2): Obsazení uvolněných lůžek · https://www.figma.com/design/6MuZPIqmrziZoZwyqEKsyK/Design-system-v2?node-id=28356-40381 (360 px: 28356-40824)
export function SubstitutesPanel({
  eventId,
  term,
  onConfirmed,
  onTaken,
  hasWaitlistedParticipants = false,
}: {
  eventId: string
  term: TermOccupancy
  hasWaitlistedParticipants?: boolean
  onConfirmed: (applicationId: string) => void
  onTaken: (taken: SubstituteTaken) => void
}) {
  const { t } = useTranslation("eventOverview")
  const query = useQuery(substitutesQueryOptions(eventId, term.id))
  const [chosen, setChosen] = useState<Substitute | null>(null)
  const list = query.data
  if (!list) return null
  if (list.items.length === 0) {
    if (list.evaluationMode !== "MANUAL") return null
    const free = list.freeBeds
    const hasFreeBeds = free.MALE > 0 || free.FEMALE > 0
    if (!hasFreeBeds && !hasWaitlistedParticipants) return null
    return (
      <section className="flex flex-col gap-3 rounded-lg border border-border-strong bg-card p-4 md:p-6 nested:border-border">
        <h2 className="text-lg font-semibold">
          {t(hasFreeBeds ? "substitutes.emptyTitle" : "substitutes.fullTitle")}
        </h2>
        {list.roomMode === "SHARED" ? (
          <p>{t("substitutes.occupied", { confirmed: term.confirmed, capacity: term.capacity })}</p>
        ) : term.byGender ? (
          <div className="text-sm">
            {(["MALE", "FEMALE"] as const).map((gender) => {
              const group = term.byGender![gender]
              if (hasFreeBeds ? free[gender] <= 0 : group.capacity === 0 && group.confirmed === 0) {
                return null
              }
              return (
                <p key={gender}>
                  {t(gender === "MALE" ? "substitutes.groupMale" : "substitutes.groupFemale")} ·{" "}
                  {t("substitutes.occupied", {
                    confirmed: group.confirmed,
                    capacity: group.capacity,
                  })}
                </p>
              )
            })}
          </div>
        ) : null}
        {hasFreeBeds ? (
          <div className="text-sm">
            {list.roomMode === "SHARED" ? (
              <p>{t("substitutes.freeShared", { count: free.MALE })}</p>
            ) : (
              <>
                {free.MALE > 0 && <p>{t("substitutes.freeMale", { count: free.MALE })}</p>}
                {free.FEMALE > 0 && <p>{t("substitutes.freeFemale", { count: free.FEMALE })}</p>}
              </>
            )}
          </div>
        ) : (
          <p>{t("substitutes.fullDetail")}</p>
        )}
        <a
          href="#term-waitlist"
          className="self-start text-sm text-link underline"
        >
          {t("substitutes.openWaitlist")}
        </a>
      </section>
    )
  }
  const range = formatDateRange(term.startsOn, term.endsOn, { shouldShowYear: true })
  // Men and women wait for different beds; shared rooms use one queue.
  const groups =
    list.roomMode === "SHARED"
      ? [
          {
            key: "shared",
            title: t("substitutes.groupShared"),
            freeBeds: t("substitutes.freeShared", { count: list.freeBeds.MALE }),
            items: list.items,
          },
        ]
      : (["MALE", "FEMALE"] as const)
          .map((gender) => ({
            key: gender,
            title: t(gender === "MALE" ? "substitutes.groupMale" : "substitutes.groupFemale"),
            freeBeds:
              gender === "MALE"
                ? t("substitutes.freeMale", { count: list.freeBeds.MALE })
                : t("substitutes.freeFemale", { count: list.freeBeds.FEMALE }),
            items: list.items.filter((item) => item.gender === gender),
          }))
          .filter((group) => group.items.length > 0)
  const proposals = list.items.filter((item) => item.isProposed)
  return (
    <>
      {proposals.map((proposal) => (
        <SubstituteProposal
          key={proposal.applicationId}
          eventId={eventId}
          term={term}
          list={list}
          substitute={proposal}
          onConfirmed={onConfirmed}
          onTaken={onTaken}
        />
      ))}
      <section
        aria-label={t("substitutes.list")}
        className="flex flex-col gap-6 rounded-lg border border-border-strong bg-card p-4 md:p-6 nested:border-border"
      >
        <div className="flex flex-col gap-1">
          <h2 className="text-lg font-semibold">{t("substitutes.title")}</h2>
          <p className="text-sm text-muted-foreground">{t("substitutes.intro")}</p>
        </div>
        {groups.map((group) => (
          <SubstituteGroup
            key={group.key}
            eventId={eventId}
            title={group.title}
            freeBeds={group.freeBeds}
            items={group.items}
            range={range}
            onChoose={setChosen}
          />
        ))}
        {chosen && (
          <ConfirmSubstituteDialog
            eventId={eventId}
            term={term}
            list={list}
            substitute={chosen}
            onClose={() => setChosen(null)}
            onConfirmed={(applicationId) => {
              setChosen(null)
              onConfirmed(applicationId)
            }}
            onTaken={(taken) => {
              setChosen(null)
              onTaken(taken)
            }}
          />
        )}
      </section>
    </>
  )
}

// A freed bed and the first substitute of its bed group, confirmed in one step. The
// list below it stays for confirming someone else.
function SubstituteProposal({
  eventId,
  term,
  list,
  substitute,
  onConfirmed,
  onTaken,
}: {
  eventId: string
  term: SubstituteTerm
  list: SubstituteList
  substitute: Substitute
  onConfirmed: (applicationId: string) => void
  onTaken: (taken: SubstituteTaken) => void
}) {
  const { t } = useTranslation("eventOverview")
  const client = useQueryClient()
  const kind = bedKind(list, substitute.gender)
  const name = label(substitute)
  const range = formatDateRange(term.startsOn, term.endsOn, { shouldShowYear: true })
  const confirm = useMutation({
    mutationFn: () => confirmSubstitute(eventId, term.id, substitute.applicationId),
    onSuccess: () => {
      void client.invalidateQueries({ queryKey: overviewKeys.all() })
      onConfirmed(substitute.applicationId)
    },
    onError: (error) => {
      // Someone took the bed since the proposal was shown: the proposal is stale.
      if (apiErrorCode(error) === "BED_ALREADY_TAKEN") {
        void client.invalidateQueries({ queryKey: overviewKeys.all() })
        onTaken({ name, range, beds: t(`substitutes.free${kind}`, { count: 0 }) })
      }
    },
  })
  return (
    <section
      aria-label={t(`substitutes.proposal.title${kind}`)}
      className="flex flex-col items-start gap-3 rounded-lg border border-border-strong bg-card p-4 nested:border-border"
    >
      <h2 className="text-lg font-semibold">{t(`substitutes.proposal.title${kind}`)}</h2>
      <p className="text-sm">
        {t(
          substitute.gender === "FEMALE"
            ? "substitutes.proposal.bodyFemale"
            : "substitutes.proposal.bodyMale",
          { range, name },
        )}
      </p>
      <PendingButton
        isPending={confirm.isPending}
        className="w-full md:w-55"
        aria-label={`${t("substitutes.proposal.confirm")}: ${name}`}
        onClick={() => confirm.mutate()}
      >
        {t("substitutes.proposal.confirm")}
      </PendingButton>
      {confirm.isError && apiErrorCode(confirm.error) !== "BED_ALREADY_TAKEN" && (
        <Alert variant="destructive">
          <AlertDescription>{confirm.error.message}</AlertDescription>
        </Alert>
      )}
    </section>
  )
}

const label = (item: Substitute) => `${item.firstName} ${item.lastName}`

/** One queue of substitutes: a table on desktop, a list on mobile, in order of receipt. */
function SubstituteGroup({
  eventId,
  title,
  freeBeds,
  items,
  range,
  onChoose,
}: {
  eventId: string
  title: string
  freeBeds: string
  items: Substitute[]
  range: string
  onChoose: (item: Substitute) => void
}) {
  const { t } = useTranslation("eventOverview")
  const detailLink = useApplicationListLink(eventId, "substitutes", "terms")
  return (
    <section
      aria-label={title}
      className="flex flex-col gap-3"
    >
      <div className="flex flex-wrap items-end justify-between gap-x-4 gap-y-1">
        <div>
          <h3 className="text-base font-semibold">{title}</h3>
          <p className="text-sm text-muted-foreground">
            {range} · {freeBeds}
          </p>
        </div>
        <p className="text-sm text-muted-foreground">{t("applications.sortQueue")}</p>
      </div>
      <div className="hidden md:block">
        <Table>
          <TableHeader>
            <TableRow className="hover:bg-card">
              {(["participant", "terms", "submitted", "actions"] as const).map((key) => (
                <TableHead
                  key={key}
                  className={key === "actions" ? "text-right" : undefined}
                >
                  {t(`applications.${key}`)}
                </TableHead>
              ))}
            </TableRow>
          </TableHeader>
          <TableBody>
            {items.map((item) => (
              <TableRow
                key={item.applicationId}
                className="relative h-16 focus-within:bg-muted"
              >
                <TableCell>
                  <Link
                    {...detailLink(item.applicationId)}
                    className="font-medium underline after:absolute after:inset-0"
                  >
                    {label(item)}
                  </Link>
                  <Person item={item} />
                </TableCell>
                <TableCell>
                  <TermStatus
                    item={item}
                    range={range}
                  />
                </TableCell>
                <TableCell>{formatDateTime(item.submittedAt)}</TableCell>
                <TableCell className="text-right">
                  <ConfirmButton
                    item={item}
                    onChoose={onChoose}
                  />
                </TableCell>
              </TableRow>
            ))}
          </TableBody>
        </Table>
      </div>
      <ul className="divide-y text-sm md:hidden">
        {items.map((item) => (
          <li
            key={item.applicationId}
            className="relative flex flex-col items-start gap-2 py-3 first:pt-0 last:pb-0"
          >
            <Link
              {...detailLink(item.applicationId)}
              className="font-medium underline after:absolute after:inset-0"
            >
              {label(item)}
            </Link>
            <Person item={item} />
            <TermStatus
              item={item}
              range={range}
            />
            <ConfirmButton
              item={item}
              onChoose={onChoose}
            />
          </li>
        ))}
      </ul>
    </section>
  )
}

function ConfirmButton({
  item,
  onChoose,
}: {
  item: Substitute
  onChoose: (item: Substitute) => void
}) {
  const { t } = useTranslation("eventOverview")
  return (
    <Button
      variant="outline"
      className="relative w-full md:w-auto md:min-w-48"
      aria-label={`${t("substitutes.confirm")}: ${label(item)}`}
      onClick={() => onChoose(item)}
    >
      {t("substitutes.confirm")}
    </Button>
  )
}

function Person({ item }: { item: Substitute }) {
  const { t } = useTranslation("eventOverview")
  return (
    <p className="text-xs wrap-anywhere text-muted-foreground">
      {formatDate(item.birthDate)} ·{" "}
      {t(item.gender === "FEMALE" ? "applications.female" : "applications.male")} · {item.email}
    </p>
  )
}

/** The term and the purple waitlist chip, "Náhradník" with the position. */
function TermStatus({ item, range }: { item: Substitute; range: string }) {
  const { t } = useTranslation("eventOverview")
  return (
    <div className="flex flex-wrap items-center gap-2">
      <span>{range}</span>
      <Badge variant="waitlist">
        {t("applications.waitlistedPosition", { position: item.position })}
      </Badge>
    </div>
  )
}

export function ConfirmSubstituteDialog({
  eventId,
  term,
  list,
  substitute,
  onClose,
  onConfirmed,
  onTaken,
}: {
  eventId: string
  term: SubstituteTerm
  list: SubstituteList
  substitute: Substitute
  onClose: () => void
  onConfirmed: (applicationId: string) => void
  onTaken: (taken: SubstituteTaken) => void
}) {
  const { t } = useTranslation("eventOverview")
  const client = useQueryClient()
  const kind = bedKind(list, substitute.gender)
  const free = kind === "Female" ? list.freeBeds.FEMALE : list.freeBeds.MALE
  const { payments: hasPayments } = useEventModules(eventId)
  const name = `${substitute.firstName} ${substitute.lastName}`
  const range = formatDateRange(term.startsOn, term.endsOn, { shouldShowYear: true })
  const confirm = useMutation({
    mutationFn: () => confirmSubstitute(eventId, term.id, substitute.applicationId),
    onSuccess: () => {
      void client.invalidateQueries({ queryKey: overviewKeys.all() })
      onConfirmed(substitute.applicationId)
    },
    onError: (error) => {
      // Someone took the bed since the list was shown: the list is stale, show it as such.
      if (apiErrorCode(error) === "BED_ALREADY_TAKEN") {
        void client.invalidateQueries({ queryKey: overviewKeys.all() })
        onTaken({ name, range, beds: t(`substitutes.free${kind}`, { count: 0 }) })
      }
    },
  })
  return (
    <BulkActionDialog
      title={t("substitutes.dialogTitle", { name })}
      isBusy={confirm.isPending}
      onClose={onClose}
      submit={
        <PendingButton
          isPending={confirm.isPending}
          size="lg"
          className="h-12 md:min-w-40"
          onClick={() => confirm.mutate()}
        >
          {t("substitutes.dialogSubmit")}
        </PendingButton>
      }
    >
      <p>
        {t(
          `substitutes.dialogBody${free <= 1 ? "Last" : "More"}${hasPayments ? "" : "NoPayment"}`,
          {
            bed: t(`substitutes.bed${kind}`),
            term: range,
            price: formatCzk(substitute.priceCzk),
          },
        )}
      </p>
      {confirm.isError && apiErrorCode(confirm.error) !== "BED_ALREADY_TAKEN" && (
        <Alert variant="destructive">
          <AlertDescription>{confirm.error.message}</AlertDescription>
        </Alert>
      )}
    </BulkActionDialog>
  )
}
