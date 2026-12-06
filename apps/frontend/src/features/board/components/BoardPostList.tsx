import { Link } from "@tanstack/react-router"
import { ChevronRight } from "lucide-react"
import { useTranslation } from "react-i18next"

import { ROUTES } from "@/app/routes"
import { Badge } from "@/components/ui/badge"
import { Card } from "@/components/ui/card"
import { formatDate } from "@/lib/date"

import type { ParticipantPostItem } from "@/features/board/api/board"
import { termsLabel } from "@/features/board/lib/post-label"

/**
 * The posts of the account, newest first. Each row opens the post; new ones have the „Nové“ badge.
 */
export function BoardPostList({
  posts,
  applicationId,
  isShowingEvent,
}: {
  posts: ParticipantPostItem[]
  /** Kept in the link, so the way back from a post still leads to the application. */
  applicationId?: string
  /** More events on the board: the name of the event is part of the line above the title. */
  isShowingEvent: boolean
}) {
  const { t } = useTranslation("board")
  return (
    <Card className="gap-0 p-2">
      <ul>
        {posts.map((post, index) => {
          const meta = [
            formatDate(post.createdAt),
            ...(isShowingEvent ? [post.eventName] : []),
            termsLabel(post.terms, post.eventTermCount, t),
          ].join(" · ")
          return (
            <li
              key={post.id}
              className={index > 0 ? "border-t border-border" : undefined}
            >
              <Link
                to={ROUTES.participant.boardPost}
                params={{ postId: post.id }}
                search={{ applicationId }}
                className="flex items-center gap-2 rounded-md p-4 hover:bg-accent/40"
              >
                <span className="flex min-w-0 flex-1 flex-col gap-1">
                  <span className="flex flex-wrap items-center gap-2 text-sm text-muted-foreground">
                    {meta}
                    {post.isNew ? <Badge variant="neutral">{t("new")}</Badge> : null}
                  </span>
                  <span className="font-bold break-words">{post.title}</span>
                  <span className="truncate text-sm text-muted-foreground">{post.excerpt}</span>
                </span>
                <ChevronRight
                  aria-hidden
                  className="size-5 shrink-0 text-muted-foreground"
                />
              </Link>
            </li>
          )
        })}
      </ul>
    </Card>
  )
}
