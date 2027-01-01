import { Dialog, DialogContent } from "@/components/ui/dialog"
import { termLine } from "@/lib/term-label"

import type { Stay, WriterRole } from "@/features/participant/api/applications"
import { useSaveStay } from "@/features/participant/components/StayDialog/hooks/useSaveStay"
import { StayDeleteConfirm } from "@/features/participant/components/StayDialog/StayDeleteConfirm"
import { StayForm } from "@/features/participant/components/StayDialog/StayForm"
import type { StayMode, StayTerm } from "@/features/participant/lib/stay"

// Figma (Design system v2): US-143 Přihlašovatel · Zadání příjezdu nebo odjezdu · https://www.figma.com/design/6MuZPIqmrziZoZwyqEKsyK/Design-system-v2?node-id=24969-9260 (mobile 24969-11177)
// Figma (Design system v2): US-143 Přihlašovatel · Datum mimo termín / Odjezd před příjezdem · node-id=24969-9682 / 24969-9890
// Figma (Design system v2): US-143 Přihlašovatel · Smazat údaje · https://www.figma.com/design/6MuZPIqmrziZoZwyqEKsyK/Design-system-v2?node-id=24969-10383 (mobile 24969-11988)
export function StayDialog({
  applicationId,
  term,
  writer,
  saved,
  mode,
  onMode,
  restoreFocus,
}: {
  applicationId: string
  term: StayTerm
  writer: WriterRole
  saved: Stay
  mode: "edit" | "confirmDelete"
  onMode: (mode: StayMode) => void
  restoreFocus: () => void
}) {
  const mutation = useSaveStay({
    applicationId,
    termId: term.termId,
    writer,
    onSaved: () => onMode("view"),
  })
  const subject = termLine(term)
  const close = () => {
    if (!mutation.isPending) onMode("view")
  }

  return (
    <Dialog
      open
      onOpenChange={(isOpen) => {
        if (!isOpen) close()
      }}
    >
      <DialogContent
        className="flex max-h-[calc(100dvh-2rem)] flex-col gap-4 overflow-y-auto sm:max-w-160"
        onCloseAutoFocus={(event) => {
          event.preventDefault()
          restoreFocus()
        }}
      >
        {mode === "confirmDelete" ? (
          <StayDeleteConfirm
            subject={subject}
            error={mutation.error}
            isPending={mutation.isPending}
            onCancel={() => onMode("view")}
            onConfirm={() => mutation.mutate({ lateArrival: null, earlyDeparture: null })}
          />
        ) : (
          <StayForm
            term={term}
            saved={saved}
            subject={subject}
            error={mutation.error}
            isPending={mutation.isPending}
            onCancel={close}
            onSave={(stay) => mutation.mutate(stay)}
          />
        )}
      </DialogContent>
    </Dialog>
  )
}
