import { useTranslation } from "react-i18next"

import { Label } from "@/components/ui/label"
import { RadioGroup, RadioGroupItem } from "@/components/ui/radio-group"
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select"

import type { TransportKind, TransportSummary } from "@/features/transport/api/transport"

// Figma: Přidat způsob dopravy · Typ · https://www.figma.com/design/6MuZPIqmrziZoZwyqEKsyK/Design-system-v2?node-id=28355-4859
export function TransportTypeFields({
  kind,
  setKind,
  sourceId,
  selectSource,
  copyable,
  canAddOwn,
}: {
  kind: TransportKind
  setKind: (kind: TransportKind) => void
  sourceId: string
  selectSource: (id: string) => void
  copyable: TransportSummary[]
  canAddOwn: boolean
}) {
  const { t } = useTranslation("transport")
  return (
    <>
      <div className="flex flex-col gap-2">
        <Label id="transport-type-label">{t("typeLabel")}</Label>
        <RadioGroup
          className="gap-2"
          aria-labelledby="transport-type-label"
          value={kind}
          onValueChange={(value) => {
            setKind(value === "OWN" ? "OWN" : "SCHEDULED")
          }}
        >
          {(["SCHEDULED", "OWN"] as const)
            .filter((value) => value !== "OWN" || canAddOwn)
            .map((value) => (
              <div
                key={value}
                className="flex items-start gap-3"
              >
                <RadioGroupItem
                  value={value}
                  id={`transport-kind-${value}`}
                  className="size-5 shrink-0"
                />
                <div className="flex flex-col gap-1">
                  <Label
                    className="text-base font-normal"
                    htmlFor={`transport-kind-${value}`}
                  >
                    {t(value === "OWN" ? "typeOwn" : "typeRide")}
                  </Label>
                  <p className="text-sm text-muted-foreground">
                    {t(value === "OWN" ? "typeOwnHint" : "typeRideHint")}
                  </p>
                </div>
              </div>
            ))}
        </RadioGroup>
      </div>
      {kind === "SCHEDULED" && copyable.length > 0 ? (
        <div className="flex flex-col gap-2">
          <Label htmlFor="transport-copy">{t("copyLabel")}</Label>
          <Select
            value={sourceId || "none"}
            onValueChange={selectSource}
          >
            <SelectTrigger
              id="transport-copy"
              className="[&_[data-slot=select-value]]:min-w-0 [&_[data-slot=select-value]>span]:truncate"
            >
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="none">{t("createSteps.noCopy")}</SelectItem>
              {copyable.map((item) => (
                <SelectItem
                  key={item.id}
                  value={item.id}
                >
                  <span className="min-w-0 wrap-anywhere">
                    {item.name} · {item.departurePlace}
                  </span>
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
          <p className="text-sm text-muted-foreground">{t("copyHint")}</p>
        </div>
      ) : null}
    </>
  )
}
