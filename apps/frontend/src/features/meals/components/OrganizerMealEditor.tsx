import { useState } from "react"
import { Pencil } from "lucide-react"
import { useTranslation } from "react-i18next"

import { Button } from "@/components/ui/button"
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog"

import type { OrganizerMealState } from "@/features/meals/api/meals"

import { LoadedOrganizerMealEditorForm } from "./LoadedOrganizerMealEditorForm"

// Figma: Úprava stravování · https://www.figma.com/design/6MuZPIqmrziZoZwyqEKsyK/Design-system-v2?node-id=27267-3504 (mobile 27267-3543).
export function OrganizerMealEditor({
  eventId,
  meals,
}: {
  eventId: string
  meals: OrganizerMealState
}) {
  const { t } = useTranslation("meals")
  const [isOpen, setIsOpen] = useState(false)
  const [isSaving, setIsSaving] = useState(false)
  const label = t("edit.forPerson", { name: `${meals.firstName} ${meals.lastName}` })
  if (!meals.editable) return null
  return (
    <Dialog
      open={isOpen}
      onOpenChange={(isNextOpen) => {
        if (!isSaving) setIsOpen(isNextOpen)
      }}
    >
      <DialogTrigger asChild>
        <Button
          variant="ghost"
          size="icon"
          className="size-control shrink-0"
          title={label}
          aria-label={label}
        >
          <Pencil aria-hidden />
        </Button>
      </DialogTrigger>
      {isOpen && (
        <DialogContent
          className="max-h-[90dvh] overflow-y-auto sm:max-w-130 print:hidden"
          showCloseButton={!isSaving}
        >
          <DialogHeader>
            <DialogTitle>{t("edit.title")}</DialogTitle>
            <DialogDescription>
              {meals.firstName} {meals.lastName}
            </DialogDescription>
          </DialogHeader>
          <LoadedOrganizerMealEditorForm
            eventId={eventId}
            applicationId={meals.applicationId}
            onClose={() => setIsOpen(false)}
            onSaving={setIsSaving}
          />
        </DialogContent>
      )}
    </Dialog>
  )
}
