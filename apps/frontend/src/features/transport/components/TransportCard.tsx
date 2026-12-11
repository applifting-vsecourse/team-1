import { useState, useSyncExternalStore } from "react"
import { useTranslation } from "react-i18next"

import { Accordion, AccordionContent, AccordionItem } from "@/components/ui/accordion"
import { Card } from "@/components/ui/card"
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

// Figma: #760 Spoj · https://www.figma.com/design/6MuZPIqmrziZoZwyqEKsyK/Design-system-v2?node-id=27803-6088 (360 px: 27803-6114; menu: 27803-6424 / 27803-6450)
// Figma: #55 Doprava · Vytisknout seznam spoje · https://www.figma.com/design/6MuZPIqmrziZoZwyqEKsyK/Design-system-v2?node-id=27789-254901 (360 px: 27789-254932)
// Figma (Design system v2): Spoje · kapacita · https://www.figma.com/design/6MuZPIqmrziZoZwyqEKsyK/Design-system-v2?node-id=28020-36101 (360 px: 28020-37055)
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
  const [expandedId, setExpandedId] = useState("")
  const { absent, capacity, departureAt, departurePlace, exceededBy, id, participantsCount } =
    transport
  const hasCapacity = capacity !== null
  const name = transport.kind === "OWN" ? t("own") : transport.name

  const isDesktop = useSyncExternalStore(subscribeToLayout, isDesktopLayout)
  return (
    <Card className="relative isolate min-w-0 p-4 lg:px-5">
      <Accordion
        type="single"
        collapsible
        value={expandedId}
        onValueChange={setExpandedId}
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
          setExpandedId((current) => (current === id ? "" : id))
        }}
      >
        <AccordionItem
          value={id}
          className={cn(
            "grid grid-cols-[minmax(0,1fr)_auto] items-start gap-x-2 gap-y-3 lg:items-center",
            // The capacity gets its own column only on a card that shows one.
            hasCapacity
              ? "lg:grid-cols-[minmax(0,1fr)_12.5rem_auto_auto]"
              : "lg:grid-cols-[minmax(0,1fr)_auto_auto]",
          )}
        >
          <TransportCardSummary
            name={name}
            departureAt={departureAt}
            departurePlace={departurePlace}
          />
          {hasCapacity ? (
            <TransportCapacity
              capacity={capacity}
              exceededBy={exceededBy}
            />
          ) : null}
          {/* Match focus order to the visual layout with one instance per control. */}
          {(isDesktop ? ["participants", "menu"] : ["menu", "participants"]).map((control) =>
            control === "menu" ? (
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

          <div className="relative z-10 col-span-full has-[[hidden]]:hidden">
            <AccordionContent className="border-t pt-3 pb-0">
              <TransportParticipantsPreview
                eventId={eventId}
                transportId={id}
              />
            </AccordionContent>
          </div>
          {absent.length > 0 && (
            // Above the row's stretched trigger, so the names can be clicked.
            <div className="relative z-10 col-span-full border-t">
              <TransportAbsentList
                eventId={eventId}
                transportName={name}
                absent={absent}
              />
            </div>
          )}
        </AccordionItem>
      </Accordion>
    </Card>
  )
}
