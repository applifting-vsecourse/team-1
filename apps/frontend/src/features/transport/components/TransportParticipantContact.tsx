import { useId } from "react"
import { ChevronDown } from "lucide-react"
import { useTranslation } from "react-i18next"

import { Button } from "@/components/ui/button"

import type { TransportParticipant } from "@/features/transport/api/transport"

export function TransportParticipantContact({
  participant,
  isExpanded,
  onToggle,
}: {
  participant: TransportParticipant
  isExpanded: boolean
  onToggle: (shouldExpand: boolean) => void
}) {
  const { t } = useTranslation("transport")
  const contactId = useId()
  const action = t(isExpanded ? "hideContact" : "showContact")
  const { name, email, phone } = participant

  return (
    <>
      <Button
        type="button"
        variant="ghost"
        size="icon-lg"
        aria-controls={contactId}
        aria-expanded={isExpanded}
        aria-label={name + " · " + action}
        className="relative z-10 [&[aria-expanded=true]>svg]:rotate-180"
        onClick={() => onToggle(!isExpanded)}
      >
        <ChevronDown aria-hidden />
      </Button>
      <div
        id={contactId}
        hidden={!isExpanded}
        className="relative col-span-2 space-y-1 py-1 wrap-anywhere whitespace-normal text-muted-foreground"
      >
        {isExpanded && (
          <>
            <p>{email}</p>
            {phone && <p>{phone}</p>}
          </>
        )}
      </div>
    </>
  )
}
