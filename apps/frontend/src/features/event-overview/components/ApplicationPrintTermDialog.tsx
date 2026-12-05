import { useTranslation } from "react-i18next"

import { Button } from "@/components/ui/button"
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog"
import { termLine } from "@/lib/term-label"

import type { TermOccupancy } from "@/features/event-overview/api/occupancy"

export function ApplicationPrintTermDialog({
  terms,
  onClose,
  onSelect,
  onCloseAutoFocus,
}: {
  terms: TermOccupancy[]
  onClose: () => void
  onSelect: (term: TermOccupancy) => void
  onCloseAutoFocus: (event: Event) => void
}) {
  const { t } = useTranslation("eventOverview")
  return (
    <Dialog
      open
      onOpenChange={onClose}
    >
      <DialogContent onCloseAutoFocus={onCloseAutoFocus}>
        <DialogHeader>
          <DialogTitle>{t("printChecklist.title")}</DialogTitle>
          <DialogDescription>{t("printChecklist.chooseTerm")}</DialogDescription>
        </DialogHeader>
        {terms.length === 0 ? (
          <p role="status">{t("printChecklist.noTerms")}</p>
        ) : (
          <ul className="flex flex-col gap-2">
            {terms.map((term) => (
              <li key={term.id}>
                <Button
                  type="button"
                  variant="outline"
                  size="lg"
                  className="h-auto min-h-control w-full justify-start py-2 text-start break-words whitespace-normal"
                  onClick={() => onSelect(term)}
                >
                  {termLine(term)}
                </Button>
              </li>
            ))}
          </ul>
        )}
      </DialogContent>
    </Dialog>
  )
}
