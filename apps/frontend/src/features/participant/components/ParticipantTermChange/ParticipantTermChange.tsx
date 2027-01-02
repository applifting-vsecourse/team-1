import { useTranslation } from "react-i18next"

import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog"

import type { MyApplication } from "@/features/participant/api/applications"
import { useChangeTerms } from "@/features/participant/components/ParticipantTermChange/hooks/useChangeTerms"
import { useTermChoice } from "@/features/participant/components/ParticipantTermChange/hooks/useTermChoice"
import type { ChangeMode } from "@/features/participant/components/ParticipantTermChange/lib/change-impact"
import { TermChangeBody } from "@/features/participant/components/ParticipantTermChange/TermChangeBody"
import { TermChangeFooter } from "@/features/participant/components/ParticipantTermChange/TermChangeFooter"

/**
 * The participant changes a term or cancels from a dialog over the application
 * detail. The result is a toast; there is no result page.
 */
// Figma (Design system v2): #408 Dialog · změna termínu · https://www.figma.com/design/6MuZPIqmrziZoZwyqEKsyK/Design-system-v2?node-id=22640-37880 (mobile: 22640-38042)
// Figma (Design system v2): #408 Dialog · odhlášení termínu · https://www.figma.com/design/6MuZPIqmrziZoZwyqEKsyK/Design-system-v2?node-id=22640-38153 (mobile: 22640-38316)
// Figma (Design system v2): #408 Dialog · žádost o odhlášení · https://www.figma.com/design/6MuZPIqmrziZoZwyqEKsyK/Design-system-v2?node-id=22640-38428 (mobile: 22640-38601)
// Figma (Design system v2): #551 Dialog · změnit termín · zaplaceno · https://www.figma.com/design/6MuZPIqmrziZoZwyqEKsyK/Design-system-v2?node-id=27256-31092 (mobile: 27256-31244)
// Figma (Design system v2): #551 Dialog · odhlásit · zaplaceno · https://www.figma.com/design/6MuZPIqmrziZoZwyqEKsyK/Design-system-v2?node-id=27256-31590 (mobile: 27256-31736)
// Figma (Design system v2): #551 Dialog · žádost o odhlášení · zaplaceno · https://www.figma.com/design/6MuZPIqmrziZoZwyqEKsyK/Design-system-v2?node-id=27256-32301 (mobile: 27256-32440)
export function ParticipantTermChange({
  application,
  mode,
  onClose,
}: {
  application: MyApplication
  mode: ChangeMode
  onClose: () => void
}) {
  const { t } = useTranslation("participant")
  const choice = useTermChoice(application, mode)
  const { options, isImmediate, selection } = choice
  const mutation = useChangeTerms({
    applicationId: application.id,
    mode,
    isImmediate,
    selectedIds: selection.selectedIds,
    currentIds: selection.currentIds,
    target: mode === "change" ? selection.target : undefined,
    onSaved: onClose,
  })

  const title = t(
    mode === "change"
      ? "change.title"
      : isImmediate
        ? "change.cancelTitle"
        : "change.cancelRequestTitle",
  )
  const subject = `${application.firstName} ${application.lastName} · ${application.eventName}`

  return (
    <Dialog
      open
      onOpenChange={(isOpen) => {
        if (!isOpen && !mutation.isPending) onClose()
      }}
    >
      <DialogContent
        showCloseButton={false}
        className="flex max-h-[calc(100dvh-2rem)] flex-col gap-0 overflow-hidden p-0 sm:max-w-160"
      >
        <div className="flex [scrollbar-width:thin] flex-col gap-4 overflow-y-auto p-6">
          <DialogHeader className="text-left">
            <DialogTitle className="text-2xl">{title}</DialogTitle>
            <DialogDescription className="sr-only">{subject}</DialogDescription>
          </DialogHeader>
          <p>{subject}</p>
          <TermChangeBody
            application={application}
            mode={mode}
            choice={choice}
            saveError={mutation.error}
          />
          <TermChangeFooter
            mode={mode}
            isImmediate={isImmediate}
            isReady={!options.isPending && !options.isError}
            isPending={mutation.isPending}
            canSubmit={
              selection.canSubmit &&
              !options.isFetching &&
              (mode === "cancel" || !isImmediate || Boolean(selection.target?.statusAfterChange))
            }
            onClose={onClose}
            onSubmit={() => mutation.mutate()}
          />
        </div>
      </DialogContent>
    </Dialog>
  )
}
