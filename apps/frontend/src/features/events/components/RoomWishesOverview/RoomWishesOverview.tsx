import { useId, type ReactNode } from "react"
import { useQuery } from "@tanstack/react-query"
import { useTranslation } from "react-i18next"

import { EmptyState } from "@/components/molecules/EmptyState"
import { ErrorState } from "@/components/molecules/ErrorState"
import { LoadingState } from "@/components/molecules/LoadingState"

import { roomAssignmentsQueryOptions } from "@/features/events/api/room-assignments"
import { useWishesSearch } from "@/features/events/components/RoomWishesOverview/hooks/useWishesSearch"
import { wishRows } from "@/features/events/lib/room-wishes"

import { WishesToggle } from "./WishesToggle"
import { WishFilterButtons } from "./WishFilterButtons"
import { WishFilterToggle } from "./WishFilterToggle"
import { WishTable } from "./WishTable"

// Figma (Design system v2): #651 · Nesplněná přání https://www.figma.com/design/6MuZPIqmrziZoZwyqEKsyK/Design-system-v2?node-id=27282-155564 (mobile 27282-156085)
// Figma (Design system v2): #631 Varianta C · https://www.figma.com/design/6MuZPIqmrziZoZwyqEKsyK/Design-system-v2?node-id=27223-118059 · mobile 27223-118712
// Figma (Design system v2): #692 Přání · přehled · https://www.figma.com/design/6MuZPIqmrziZoZwyqEKsyK/Design-system-v2?node-id=27782-240204 (mobile 27782-240468)
// Figma (Design system v2): #692 Přání · prázdný stav · https://www.figma.com/design/6MuZPIqmrziZoZwyqEKsyK/Design-system-v2?node-id=27782-240636 (mobile 27782-240812)
export function RoomWishesOverview({
  eventId,
  termId,
  children,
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
  const { filter, setFilter, isOpen, setIsOpen } = useWishesSearch()
  const panelId = useId()
  const wishes = wishRows(data)
  const counts = {
    all: wishes.all.length,
    unfulfilled: wishes.unfulfilled.length,
    impossible: wishes.impossible.length,
    fulfilled: wishes.fulfilled.length,
  }

  if (!children) {
    if (isError) {
      return (
        <ErrorState
          title={t("roomWishes.loadFailed")}
          error={error}
          onRetry={() => void refetch()}
        />
      )
    }
    if (!data) return <LoadingState />
    if (counts.all === 0) return <EmptyState title={t("roomWishes.emptyTitle")} />
    return (
      <>
        <WishFilterToggle
          counts={counts}
          filter={filter}
          onChange={setFilter}
        />
        <WishTable
          eventId={eventId}
          rows={wishes[filter]}
          isStandalone
        />
      </>
    )
  }

  const hasWishesData = Boolean(data) && !isError
  const canOpen = hasWishesData && counts.all > 0
  const isExpanded = isOpen && canOpen
  return (
    <>
      {children(
        <WishesToggle
          attentionCount={hasWishesData ? counts.unfulfilled + counts.impossible : undefined}
          panelId={panelId}
          isExpanded={isExpanded}
          isDisabled={!canOpen}
          onToggle={() => {
            if (!isOpen) setFilter("all")
            setIsOpen(!isOpen)
          }}
        />,
      )}
      <div
        id={panelId}
        hidden={!isExpanded}
        className="print:hidden"
      >
        {isOpen ? (
          <WishTable
            eventId={eventId}
            rows={wishes[filter]}
            isStandalone={false}
            header={
              <WishFilterButtons
                counts={counts}
                filter={filter}
                onChange={setFilter}
              />
            }
          />
        ) : null}
      </div>
    </>
  )
}
