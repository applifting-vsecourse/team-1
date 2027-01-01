import { useState } from "react"
import { useQuery } from "@tanstack/react-query"
import { Plus } from "lucide-react"
import { useTranslation } from "react-i18next"

import { Seo } from "@/components/atoms/Seo"
import { EmptyState } from "@/components/molecules/EmptyState"
import { ErrorState } from "@/components/molecules/ErrorState"
import { ListSkeleton } from "@/components/molecules/ListSkeleton"
import { SectionHeader } from "@/components/molecules/SectionHeader"
import { Button } from "@/components/ui/button"

import { eventPostsQueryOptions, type OrganizerPostItem } from "@/features/board/api/board"
import { BoardPostDialog } from "@/features/board/components/BoardPostDialog/BoardPostDialog"
import { BoardPostTable } from "@/features/board/components/BoardPostTable"
import { DeleteBoardPostDialog } from "@/features/board/components/DeleteBoardPostDialog"

type Editor = { postId?: string }

/** The „Nástěnka“ tab of an event: the posts newest first, add, edit and delete. */
export function BoardAdminPage({ eventId }: { eventId: string }) {
  const { t } = useTranslation("board")
  const query = useQuery(eventPostsQueryOptions(eventId))
  const [editor, setEditor] = useState<Editor | null>(null)
  const [deleting, setDeleting] = useState<OrganizerPostItem | null>(null)
  const posts = query.data

  return (
    <div className="flex flex-col gap-6">
      <Seo title={t("admin.title")} />
      <SectionHeader
        isTitleHidden
        title={t("admin.title")}
        actions={
          <Button
            size="lg"
            onClick={() => {
              setEditor({})
            }}
          >
            <Plus aria-hidden />
            {t("admin.new")}
          </Button>
        }
      />
      {query.isError ? (
        <ErrorState
          title={t("admin.loadFailed")}
          error={query.error}
          onRetry={() => {
            void query.refetch()
          }}
        />
      ) : !posts ? (
        <ListSkeleton />
      ) : posts.length === 0 ? (
        <EmptyState message={t("admin.empty")} />
      ) : (
        <BoardPostTable
          posts={posts}
          onEdit={(post) => {
            setEditor({ postId: post.id })
          }}
          onDelete={setDeleting}
        />
      )}
      {editor ? (
        <BoardPostDialog
          key={editor.postId ?? "new"}
          eventId={eventId}
          postId={editor.postId}
          onClose={() => {
            setEditor(null)
          }}
        />
      ) : null}
      {deleting ? (
        <DeleteBoardPostDialog
          eventId={eventId}
          post={deleting}
          onClose={() => {
            setDeleting(null)
          }}
        />
      ) : null}
    </div>
  )
}
