import { useCallback, useRef, type Dispatch, type SetStateAction } from "react"
import { useMutation, useQueryClient } from "@tanstack/react-query"
import { useTranslation } from "react-i18next"

import { notify } from "@/lib/notify"

import {
  eventProgramQueryOptions,
  programKeys,
  saveProgramBlock,
  type ProgramBlock,
  type TermProgram,
} from "@/features/program/api/program"
import { useMovedBlockFocus } from "@/features/program/hooks/useMovedBlockFocus"
import type { CopyHighlight } from "@/features/program/hooks/useProgramCopyResult"
import { withMovedBlock } from "@/features/program/lib/moved-block"

/**
 * Saves a block dragged or keyboard-moved to another time and keeps focus and highlight with it.
 * `movingBlock` is the block in its new place until the saved program is loaded.
 */
export function useMoveProgramBlock({
  eventId,
  terms,
  copyHighlight,
  setCopyHighlight,
}: {
  eventId: string
  terms: TermProgram[] | undefined
  copyHighlight: CopyHighlight | null
  setCopyHighlight: Dispatch<SetStateAction<CopyHighlight | null>>
}) {
  const { t } = useTranslation("program")
  const queryClient = useQueryClient()
  // The highlight when the latest move started: only one set after that (a newer copy) wins over
  // the "+N" tile the moved block ends up in.
  const highlightAtMove = useRef<CopyHighlight | null>(null)
  const focusMovedBlock = useMovedBlockFocus(
    terms,
    // Only the "+N" tile, not the day header: that one marks where a copy landed.
    useCallback(
      (id: string) =>
        setCopyHighlight((current) =>
          current === null || current === highlightAtMove.current ? { id } : current,
        ),
      [setCopyHighlight],
    ),
  )

  const mutation = useMutation({
    mutationFn: ({ id, date, startTime, endTime, name, place, description }: ProgramBlock) =>
      saveProgramBlock(
        eventId,
        { date, startTime, endTime, name, place: place ?? "", description: description ?? "" },
        { id },
      ),
    onSuccess: async (_result, moved) => {
      // The reload below can fail; the saved move must not look undone then.
      queryClient.setQueryData(
        eventProgramQueryOptions(eventId).queryKey,
        (program) =>
          program && {
            ...program,
            terms: program.terms.map((term) => withMovedBlock(term, moved)),
          },
      )
      await queryClient.invalidateQueries({ queryKey: programKeys.event(eventId) })
      notify.success(t("saved"))
    },
    onError: (error) => notify.error(t("saveFailed"), error.message),
  })

  const move = (block: ProgramBlock) => {
    const handle = document.activeElement
    const isKeyboardMove = handle instanceof HTMLElement && handle.dataset.programMove === block.id
    highlightAtMove.current = copyHighlight
    mutation.mutate(block, {
      onSuccess: () => {
        // The highlighted day header would otherwise stay on the old day. A "+N" target is
        // highlighted again once the moved block is rendered.
        setCopyHighlight((current) => (current?.id === block.id ? null : current))
        if (isKeyboardMove) focusMovedBlock(block)
        else if (copyHighlight?.id === block.id) focusMovedBlock(block, false)
      },
      onError: () => {
        // The block goes back to where it was, and the focus with it.
        const original = terms?.flatMap(({ blocks }) => blocks).find(({ id }) => id === block.id)
        if (isKeyboardMove && original) focusMovedBlock(original)
      },
    })
  }

  return {
    move,
    isSaving: mutation.isPending,
    movingBlock: mutation.isPending ? mutation.variables : undefined,
  }
}
