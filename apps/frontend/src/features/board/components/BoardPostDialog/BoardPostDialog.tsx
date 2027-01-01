import { useQuery } from "@tanstack/react-query"
import { useTranslation } from "react-i18next"

import { ErrorState } from "@/components/molecules/ErrorState"
import { LoadingState } from "@/components/molecules/LoadingState"
import { Dialog, DialogContent, DialogDescription, DialogTitle } from "@/components/ui/dialog"

import { eventPostQueryOptions, eventTermsQueryOptions } from "@/features/board/api/board"
import { BoardPostForm } from "@/features/board/components/BoardPostDialog/BoardPostForm"

/**
 * New post, or the edit of one (`postId`): title, text and the terms it is shown for, all of them
 * ticked at first. The edit is loaded first, so the form starts with what is saved.
 */
// Figma (Design system v2): #791 / Upravit příspěvek / Desktop · https://www.figma.com/design/6MuZPIqmrziZoZwyqEKsyK/Design-system-v2?node-id=27824-66319 (360 px: node-id=27824-66514)
export function BoardPostDialog({
  eventId,
  postId,
  onClose,
}: {
  eventId: string
  postId?: string
  onClose: () => void
}) {
  const { t } = useTranslation("board")
  const terms = useQuery(eventTermsQueryOptions(eventId))
  const post = useQuery({
    ...eventPostQueryOptions(eventId, postId ?? ""),
    enabled: Boolean(postId),
  })
  const failed = terms.error ?? post.error

  return (
    <Dialog
      open
      onOpenChange={(isOpen) => {
        if (!isOpen) onClose()
      }}
    >
      <DialogContent className={postId ? "sm:max-w-130" : "gap-4 p-4 sm:max-w-148 sm:p-6"}>
        <DialogTitle className={postId ? undefined : "pr-8 text-2xl"}>
          {t(postId ? "dialog.editTitle" : "dialog.newTitle")}
        </DialogTitle>
        <DialogDescription className="sr-only">
          {t(postId ? "dialog.editTitle" : "dialog.newTitle")}
        </DialogDescription>
        {failed ? (
          <ErrorState
            title={t("dialog.loadFailed")}
            error={failed}
            onRetry={() => {
              void terms.refetch()
              if (postId) void post.refetch()
            }}
          />
        ) : !terms.data || (postId && !post.data) ? (
          <LoadingState />
        ) : (
          <BoardPostForm
            eventId={eventId}
            terms={terms.data}
            post={post.data}
            onClose={onClose}
          />
        )}
      </DialogContent>
    </Dialog>
  )
}
