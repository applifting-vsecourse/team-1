import { useState, useSyncExternalStore } from "react"
import { useTranslation } from "react-i18next"

import { Card } from "@/components/ui/card"
import { Collapsible, CollapsibleContent } from "@/components/ui/collapsible"
import { cn } from "@/lib/utils"

import type { TransportSummary } from "@/features/transport/api/transport"
import { TransportCapacity } from "@/features/transport/components/TransportCapacity"

import { TransportAbsentList } from "./TransportAbsentList"
import { TransportCardMenu } from "./TransportCardMenu"
import { TransportCardParticipantCount } from "./TransportCardParticipantCount"
import { TransportCardSummary } from "./TransportCardSummary"
import { TransportParticipantsPreview } from "./TransportParticipantsPreview"

const desktopLayout = () => window.matchMedia?.("(width >= 64rem)")
const isDesktopLayout = () => desktopLayout()?.matches ?? true

function subscribeToLayout(onChange: () => void) {
  const media = desktopLayout()
  media?.addEventListener("change", onChange)
  return () => media?.removeEventListener("change", onChange)
}

// Figma (Design system v2): Karty spojů · sbalené, nad kapacitu · https://www.figma.com/design/6MuZPIqmrziZoZwyqEKsyK/Design-system-v2?node-id=28377-121794 (360 px: 28377-125365)
// Figma (Design system v2): Detail rozbalený · Účastníci a Nepojedou · https://www.figma.com/design/6MuZPIqmrziZoZwyqEKsyK/Design-system-v2?node-id=28377-123574 (360 px: 28377-126729)
// Figma (Design system v2): Menu spoje otevřené · https://www.figma.com/design/6MuZPIqmrziZoZwyqEKsyK/Design-system-v2?node-id=28377-124475 (360 px: 28377-127422)
// Figma (Design system v2): Menu spoje · Vlastní doprava · https://www.figma.com/design/6MuZPIqmrziZoZwyqEKsyK/Design-system-v2?node-id=28377-128168
export function TransportCard({
  eventId,
  transport,
  isPrintPreparing,
  onPrint,
  onEdit,
  onDelete,
}: {
  eventId: string
  transport: TransportSummary
  isPrintPreparing: boolean
  onPrint: () => void
  onEdit: () => void
  onDelete: () => void
}) {
  const { t } = useTranslation("transport")
  const [isOpen, setIsOpen] = useState(false)
  const { absent, capacity, departureAt, departurePlace, exceededBy, id, participantsCount } =
    transport
  const hasCapacity = capacity !== null
  const name = transport.kind === "OWN" ? t("own") : transport.name

  const isDesktop = useSyncExternalStore(subscribeToLayout, isDesktopLayout)
  return (
    <Card className="relative isolate min-w-0 p-4 lg:px-5">
      <Collapsible
        open={isOpen}
        onOpenChange={setIsOpen}
        className={cn(
          "grid grid-cols-[minmax(0,1fr)_auto] items-start gap-x-2 gap-y-3 lg:items-center lg:gap-x-4",
          // The capacity gets its own column only on a card that shows one.
          hasCapacity
            ? "lg:grid-cols-[minmax(0,1fr)_auto_auto_auto]"
            : "lg:grid-cols-[minmax(0,1fr)_auto_auto]",
        )}
        onClick={(event) => {
          // The summary sits above the stretched trigger so its text can be selected.
          if (!(event.target instanceof Element)) return
          const summary = event.target.closest("[data-transport-summary]")
          if (!summary || !event.currentTarget.contains(summary)) return
          const selection = summary.ownerDocument.getSelection()
          if (
            selection &&
            !selection.isCollapsed &&
            selection.getRangeAt(0).intersectsNode(summary)
          ) {
            return
          }
          setIsOpen((isCurrentlyOpen) => !isCurrentlyOpen)
        }}
      >
        <TransportCardSummary
          name={name}
          departureAt={departureAt}
          departurePlace={departurePlace}
        />
        {/* Match focus order to the visual layout with one instance per control. */}
        {(isDesktop
          ? ["capacity", "participants", "menu"]
          : ["menu", "capacity", "participants"]
        ).map((control) =>
          control === "capacity" ? (
            hasCapacity && (
              <TransportCapacity
                key={control}
                capacity={capacity}
                exceededBy={exceededBy}
              />
            )
          ) : control === "menu" ? (
            <TransportCardMenu
              key={control}
              name={name}
              hasCapacity={hasCapacity}
              canPrint={transport.kind === "SCHEDULED"}
              isPrintPreparing={isPrintPreparing}
              onPrint={onPrint}
              onEdit={onEdit}
              onDelete={onDelete}
            />
          ) : (
            <TransportCardParticipantCount
              key={control}
              name={name}
              hasCapacity={hasCapacity}
              participantsCount={participantsCount}
            />
          ),
        )}

        {/* Above the row's stretched trigger, so the names can be clicked. */}
        <CollapsibleContent className="relative z-10 col-span-full flex flex-col gap-3">
          <div className="border-t px-3 py-2 lg:px-4 lg:py-3">
            <TransportParticipantsPreview
              eventId={eventId}
              transportId={id}
            />
          </div>
          {absent.length > 0 && (
            <TransportAbsentList
              eventId={eventId}
              absent={absent}
            />
          )}
        </CollapsibleContent>
      </Collapsible>
    </Card>
  )
}
