import type { TermProgram } from "@/features/program/api/program"
import { DeleteProgramBlockDialog } from "@/features/program/components/DeleteProgramBlockDialog"
import { ProgramBlockDetailDialog } from "@/features/program/components/ProgramBlockDetailDialog/ProgramBlockDetailDialog"
import { ProgramBlockDialog } from "@/features/program/components/ProgramBlockDialog/ProgramBlockDialog"
import type { useProgramBlockDialogs } from "@/features/program/hooks/useProgramBlockDialogs"

/** The detail, the add / edit form and the delete confirmation of a block. */
export function ProgramBlockDialogs({
  eventId,
  term,
  dialogs: { viewing, setViewing, editor, setEditor, deleting, setDeleting },
  onCloseAutoFocus,
}: {
  eventId: string
  term: TermProgram
  dialogs: ReturnType<typeof useProgramBlockDialogs>
  onCloseAutoFocus: (event: Event, trigger?: HTMLButtonElement) => void
}) {
  return (
    <>
      {viewing ? (
        <ProgramBlockDetailDialog
          block={viewing.block}
          returnFocus={viewing.trigger}
          onEdit={() => {
            setEditor({ block: viewing.block, date: viewing.block.date, trigger: viewing.trigger })
            setViewing(null)
          }}
          onDelete={() => {
            setDeleting({ block: viewing.block, trigger: viewing.trigger })
            setViewing(null)
          }}
          onClose={() => {
            setViewing(null)
          }}
        />
      ) : null}
      {editor ? (
        <ProgramBlockDialog
          key={editor.block?.id ?? "new"}
          eventId={eventId}
          term={term}
          block={editor.block}
          defaultDate={editor.date}
          defaultTimes={editor.range}
          onCloseAutoFocus={(event) => onCloseAutoFocus(event, editor.trigger)}
          onClose={() => {
            setEditor(null)
          }}
        />
      ) : null}
      {deleting ? (
        <DeleteProgramBlockDialog
          eventId={eventId}
          block={deleting.block}
          onCloseAutoFocus={(event) => onCloseAutoFocus(event, deleting.trigger)}
          onClose={() => {
            setDeleting(null)
          }}
        />
      ) : null}
    </>
  )
}
