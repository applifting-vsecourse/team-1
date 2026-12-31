import { useTranslation } from "react-i18next"

import { Checkbox } from "@/components/ui/checkbox"
import { Label } from "@/components/ui/label"
import { cn } from "@/lib/utils"

import { termLine, type OtherTermOffer } from "@/features/events/components/room-assignment-terms"
import { RoomMoveTermDetails } from "@/features/events/components/RoomMoveTermDetails"

// Figma: Přesunout účastníka · další termíny · https://www.figma.com/design/6MuZPIqmrziZoZwyqEKsyK/Design-system-v2?node-id=28339-242684 · https://www.figma.com/design/6MuZPIqmrziZoZwyqEKsyK/Design-system-v2?node-id=28339-242958
// Figma: Přesunout účastníka · zaškrtnutý zamčený termín · https://www.figma.com/design/6MuZPIqmrziZoZwyqEKsyK/Design-system-v2?node-id=28339-243252 · https://www.figma.com/design/6MuZPIqmrziZoZwyqEKsyK/Design-system-v2?node-id=28339-243526
export function AssignmentOtherTerms({
  roomName,
  offers,
  checked,
  isMove,
  onChange,
}: {
  roomName: string
  offers: OtherTermOffer[]
  checked: OtherTermOffer[]
  isMove: boolean
  onChange: (termId: string, value: boolean) => void
}) {
  const { t } = useTranslation("events")
  if (!offers.length) return null
  return (
    <fieldset
      className={cn(
        "flex shrink-0 flex-col gap-3 rounded-lg border border-border p-3",
        isMove && "rounded-md",
      )}
      aria-labelledby="also-terms-title"
    >
      <p
        className="text-sm font-medium"
        id="also-terms-title"
      >
        {t(
          isMove || offers.length > 1
            ? "roomAssignments.alsoTitleMany"
            : "roomAssignments.alsoTitle",
        )}
      </p>
      {offers.map((offer) => {
        const { other, match, state } = offer
        if (!match && !isMove) {
          return (
            <p
              key={other.termId}
              className="text-sm text-muted-foreground"
            >
              {t("roomAssignments.alsoMissing", { term: termLine(other) })}
            </p>
          )
        }
        const id = `also-${other.termId}`
        const detailsId = `${id}-details`
        return (
          <div
            key={id}
            className={cn(
              "grid grid-cols-[auto_minmax(0,1fr)] gap-x-3",
              isMove && "items-center gap-y-0.5",
            )}
          >
            <Checkbox
              id={id}
              checked={checked.includes(offer)}
              disabled={!match}
              aria-describedby={isMove ? detailsId : undefined}
              onCheckedChange={(value) => onChange(other.termId, value === true)}
            />
            <Label
              htmlFor={id}
              className={cn(
                "min-h-6 text-base font-normal",
                isMove ? "py-2" : "flex-col items-start gap-0.5",
              )}
            >
              <span>
                {t(isMove ? "roomAssignments.alsoMove" : "roomAssignments.also", {
                  term: termLine(other),
                  room: match?.name ?? roomName,
                })}
              </span>
              {!isMove && state === "full" ? (
                <span className="text-sm text-muted-foreground">
                  {t("roomAssignments.alsoFull")}
                </span>
              ) : null}
            </Label>
            {isMove ? (
              <div
                id={detailsId}
                className="col-start-2 empty:hidden"
              >
                <RoomMoveTermDetails offer={offer} />
              </div>
            ) : null}
          </div>
        )
      })}
    </fieldset>
  )
}
