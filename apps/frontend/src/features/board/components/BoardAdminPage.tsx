import { useState } from "react"
import { useQuery } from "@tanstack/react-query"
import { Pencil, Trash2 } from "lucide-react"
import { useTranslation } from "react-i18next"

import { Seo } from "@/components/atoms/Seo"
import { EmptyState } from "@/components/molecules/EmptyState"
import { ErrorState } from "@/components/molecules/ErrorState"
import { ListSkeleton } from "@/components/molecules/ListSkeleton"
import { SectionHeader } from "@/components/molecules/SectionHeader"
import { Button } from "@/components/ui/button"
import { Card } from "@/components/ui/card"
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table"
import { formatDate } from "@/lib/date"

import { eventPostsQueryOptions, type OrganizerPostItem } from "@/features/board/api/board"
import { BoardPostDialog } from "@/features/board/components/BoardPostDialog"
import { BoardPostTerms } from "@/features/board/components/BoardPostTerms"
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
        <Card className="block overflow-hidden p-0">
          <Table
            className="table-fixed"
            aria-label={t("admin.title")}
          >
            <TableHeader>
              <TableRow>
                <TableHead className="px-3 md:px-4">{t("admin.columns.title")}</TableHead>
                <TableHead className="w-28 px-2 sm:w-48 md:w-64 md:px-4">
                  {t("admin.columns.terms")}
                </TableHead>
                <TableHead className="w-14 px-2 sm:w-24">
                  <span className="sr-only">{t("admin.columns.actions")}</span>
                </TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {posts.map((post) => (
                <TableRow key={post.id}>
                  <TableCell className="px-3 py-3 align-top whitespace-normal md:px-4">
                    <p className="font-medium wrap-anywhere">{post.title}</p>
                    <p className="text-sm text-muted-foreground tabular-nums">
                      <span className="sr-only">{t("admin.columns.published")} </span>
                      {formatDate(post.createdAt)}
                    </p>
                  </TableCell>
                  <TableCell className="px-2 py-3 align-top text-sm wrap-anywhere whitespace-normal md:px-4">
                    <BoardPostTerms post={post} />
                  </TableCell>
                  <TableCell className="px-2 py-2 align-top">
                    <div className="flex flex-col items-center justify-end sm:flex-row sm:gap-2">
                      <Button
                        type="button"
                        variant="ghost"
                        size="icon-sm"
                        aria-label={t("admin.edit")}
                        title={t("admin.edit")}
                        onClick={() => {
                          setEditor({ postId: post.id })
                        }}
                      >
                        <Pencil aria-hidden />
                      </Button>
                      <Button
                        type="button"
                        variant="ghost"
                        size="icon-sm"
                        aria-label={t("admin.delete")}
                        title={t("admin.delete")}
                        onClick={() => {
                          setDeleting(post)
                        }}
                      >
                        <Trash2 aria-hidden />
                      </Button>
                    </div>
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </Card>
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
