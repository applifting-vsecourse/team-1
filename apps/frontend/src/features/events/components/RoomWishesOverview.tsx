import { useId, useState, type ReactNode } from "react"
import { useQuery } from "@tanstack/react-query"
import { Link } from "@tanstack/react-router"
import { ChevronDown, ChevronRight, CircleCheck, TriangleAlert, UserRoundX } from "lucide-react"
import { useTranslation } from "react-i18next"

import { ROUTES } from "@/app/routes"
import { EmptyState } from "@/components/molecules/EmptyState"
import { ErrorState } from "@/components/molecules/ErrorState"
import { LoadingState } from "@/components/molecules/LoadingState"
import { ViewToggleGroup, ViewToggleGroupItem } from "@/components/molecules/ViewToggleGroup"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { Card } from "@/components/ui/card"
import { cn } from "@/lib/utils"

import {
  roomAssignmentsQueryOptions,
  type AssignmentParticipant,
  type RoomWish,
} from "@/features/events/api/room-assignments"
import { participantName } from "@/features/events/components/room-assignment-labels"

const statuses = ["impossible", "unfulfilled", "fulfilled"] as const
const filters = ["all", "unfulfilled", "impossible", "fulfilled"] as const
const icons = { impossible: UserRoundX, unfulfilled: TriangleAlert, fulfilled: CircleCheck }
type WishRow = { participant: AssignmentParticipant; roomName: string | null; wish: RoomWish }

const embeddedRowLayout =
  "lg:grid-cols-[minmax(0,2fr)_minmax(0,2fr)_minmax(max-content,1.25fr)_auto] lg:gap-4"
const standaloneRowLayout = "lg:grid-cols-[minmax(0,1fr)_minmax(0,1fr)_10rem_auto] lg:gap-4"

function WishStatus({
  status,
  isStandalone,
}: {
  status: RoomWish["status"]
  isStandalone: boolean
}) {
  const { t } = useTranslation("events")
  const Icon = icons[status]
  return (
    <Badge
      variant={
        status === "fulfilled" ? "success" : status === "unfulfilled" ? "warning" : "neutral"
      }
      className={cn(
        "[&>svg]:size-4",
        status === "impossible" &&
          (isStandalone
            ? "border-transparent bg-wash"
            : "border-border bg-card text-muted-foreground"),
      )}
    >
      {isStandalone ? null : <Icon aria-hidden />}
      {t(`roomWishes.${status}`)}
    </Badge>
  )
}

// Figma (Design system v2): #651 · Nesplněná přání https://www.figma.com/design/6MuZPIqmrziZoZwyqEKsyK/Design-system-v2?node-id=27282-155564 (mobile 27282-156085)
// Figma (Design system v2): #631 Varianta C · https://www.figma.com/design/6MuZPIqmrziZoZwyqEKsyK/Design-system-v2?node-id=27223-118059 · mobile 27223-118712
// Figma (Design system v2): #692 Přání · přehled · https://www.figma.com/design/6MuZPIqmrziZoZwyqEKsyK/Design-system-v2?node-id=27782-240204 (mobile 27782-240468)
// Figma (Design system v2): #692 Přání · prázdný stav · https://www.figma.com/design/6MuZPIqmrziZoZwyqEKsyK/Design-system-v2?node-id=27782-240636 (mobile 27782-240812)
export function RoomWishesOverview({
  eventId,
  termId,
  children,
  isStandalone = false,
}: {
  eventId: string
  termId: string
} & (
  | {
      children: (action: ReactNode) => ReactNode
      isStandalone?: false
    }
  | {
      isStandalone: true
      children?: never
    }
)) {
  const { t } = useTranslation("events")
  const { data, isError, error, refetch } = useQuery(roomAssignmentsQueryOptions(eventId, termId))
  const rowLayout = isStandalone ? standaloneRowLayout : embeddedRowLayout
  const [filter, setFilter] = useState<(typeof filters)[number]>("all")
  const [isOpen, setIsOpen] = useState(false)
  const panelId = useId()

  const participants = [
    ...(data?.rooms ?? []).flatMap((room) =>
      room.participants.map((participant) => ({ participant, roomName: room.name })),
    ),
    ...(data?.unassigned ?? []).map((participant) => ({ participant, roomName: null })),
  ]
  const byStatus: Record<RoomWish["status"], WishRow[]> = {
    impossible: [],
    unfulfilled: [],
    fulfilled: [],
  }
  for (const entry of participants) {
    for (const wish of entry.participant.wishes) byStatus[wish.status].push({ ...entry, wish })
  }
  const allRows = statuses.flatMap((status) => byStatus[status])

  const rows = filter === "all" ? allRows : byStatus[filter]
  const attentionCount = byStatus.unfulfilled.length + byStatus.impossible.length
  const filterLabel = (value: (typeof filters)[number]) =>
    t(isStandalone ? "roomWishes.standaloneFilterCount" : "roomWishes.filterCount", {
      label: t(`roomWishes.${value}`),
      count: value === "all" ? allRows.length : byStatus[value].length,
    })
  const hasWishesData = Boolean(data) && !isError
  const canOpen = hasWishesData && allRows.length > 0
  const isExpanded = isOpen && canOpen

  const panel = (
    <Card className="gap-0 overflow-hidden p-0">
      {isStandalone ? null : (
        <div className="space-y-3 p-4">
          <h3 className="text-xl font-semibold">{t("roomWishes.title")}</h3>
          <div className="flex flex-wrap gap-2">
            {filters.map((value) => (
              <Button
                key={value}
                type="button"
                variant="outline"
                size="sm"
                aria-pressed={filter === value}
                onClick={() => setFilter(value)}
                className={cn(
                  "border-border",
                  filter === value && "bg-accent text-accent-foreground",
                )}
              >
                {filterLabel(value)}
              </Button>
            ))}
          </div>
        </div>
      )}
      <div
        className={cn(
          "hidden px-4 text-sm lg:grid",
          isStandalone
            ? "h-10 items-center border-b-2 font-semibold"
            : "bg-muted py-3 text-muted-foreground",
          rowLayout,
        )}
      >
        <span>{t("roomWishes.participant")}</span>
        <span>{t("roomWishes.wish")}</span>
        <span>{t("roomWishes.status")}</span>
        <span
          aria-hidden
          className="w-8"
        />
      </div>
      {rows.length === 0 ? (
        <p
          className={cn(
            "border-t p-4 text-sm text-muted-foreground",
            isStandalone && "lg:border-t-0",
          )}
        >
          {t(isStandalone ? "roomWishes.noMatchingWishes" : "roomWishes.none")}
        </p>
      ) : (
        <ul>
          {rows.map(({ participant, roomName, wish }) => (
            <li
              key={`${participant.applicationTermId}:${wish.name}`}
              className={cn(
                "grid grid-cols-[minmax(0,1fr)_auto] items-center gap-y-1 border-t px-4 py-3",
                isStandalone && "first:border-t-0",
                rowLayout,
              )}
            >
              <div className="min-w-0 break-words">
                <p className={cn("font-medium lg:text-sm", isStandalone && "text-sm")}>
                  {participantName(participant)}
                </p>
                {roomName && <p className="text-sm text-muted-foreground">{roomName}</p>}
              </div>
              <div className="col-span-2 row-start-2 min-w-0 text-sm break-words lg:col-span-1 lg:col-start-2 lg:row-start-1">
                <span className="lg:hidden">
                  {t("roomWishes.wishName", { name: wish.name })}
                  {isStandalone && wish.roomName ? ` · ${wish.roomName}` : null}
                </span>
                <span className="hidden lg:inline">{wish.name}</span>
                {wish.roomName ? (
                  <p className={cn("text-muted-foreground", isStandalone && "hidden lg:block")}>
                    {wish.roomName}
                  </p>
                ) : null}
              </div>
              <div className="col-span-2 row-start-3 pt-1 lg:col-span-1 lg:col-start-3 lg:row-start-1 lg:pt-0">
                <WishStatus
                  status={wish.status}
                  isStandalone={isStandalone}
                />
              </div>
              <Button
                asChild
                variant="ghost"
                size="icon-sm"
                aria-label={t("roomWishes.openApplication", {
                  name: participantName(participant),
                })}
                className="col-start-2 row-start-1 self-start text-muted-foreground lg:col-start-4 lg:self-center"
              >
                <Link
                  to={ROUTES.organizer.application}
                  params={{ eventId, applicationId: participant.applicationId }}
                >
                  <ChevronRight aria-hidden />
                </Link>
              </Button>
            </li>
          ))}
        </ul>
      )}
    </Card>
  )
  if (!children) {
    return (
      <>
        {isError ? (
          <ErrorState
            title={t("roomWishes.loadFailed")}
            error={error}
            onRetry={() => {
              void refetch()
            }}
          />
        ) : !data ? (
          <LoadingState />
        ) : allRows.length === 0 ? (
          <EmptyState title={t("roomWishes.emptyTitle")} />
        ) : (
          <>
            <ViewToggleGroup
              isGrid
              aria-label={t("roomWishes.status")}
              value={filter}
              onValueChange={(next) => {
                const selected = filters.find((value) => value === next)
                if (selected) setFilter(selected)
              }}
            >
              {filters.map((value) => (
                <ViewToggleGroupItem
                  key={value}
                  value={value}
                >
                  {filterLabel(value)}
                </ViewToggleGroupItem>
              ))}
            </ViewToggleGroup>
            {panel}
          </>
        )}
      </>
    )
  }
  return (
    <>
      {children(
        <Button
          type="button"
          variant="outline"
          size="lg"
          className="@2xl:min-w-50"
          disabled={!canOpen}
          aria-label={
            hasWishesData ? t("roomWishes.showUnfulfilled", { count: attentionCount }) : undefined
          }
          aria-expanded={isExpanded}
          aria-controls={panelId}
          onClick={() => {
            if (!isOpen) setFilter("all")
            setIsOpen(!isOpen)
          }}
        >
          {t("roomWishes.showUnfulfilledWithoutCount")}
          {hasWishesData ? (
            <Badge
              size="sm"
              className="min-w-5 border-0 bg-brand-warm text-brand-warm-foreground tabular-nums"
              aria-hidden
            >
              {attentionCount}
            </Badge>
          ) : null}
          <ChevronDown
            className={cn("text-muted-foreground", isExpanded && "rotate-180")}
            aria-hidden
          />
        </Button>,
      )}
      <div
        id={panelId}
        hidden={!isExpanded}
        className="print:hidden"
      >
        {isOpen ? panel : null}
      </div>
    </>
  )
}
