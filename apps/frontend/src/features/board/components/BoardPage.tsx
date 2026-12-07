import { useQuery } from "@tanstack/react-query"
import { useTranslation } from "react-i18next"

import { ROUTES } from "@/app/routes"
import { BackLink } from "@/components/atoms/BackLink"
import { Seo } from "@/components/atoms/Seo"
import { BrandPageHeader } from "@/components/molecules/BrandPageHeader"
import { EmptyState } from "@/components/molecules/EmptyState"
import { ErrorState } from "@/components/molecules/ErrorState"
import { ListSkeleton } from "@/components/molecules/ListSkeleton"

import { boardQueryOptions } from "@/features/board/api/board"
import { BoardPostDetail } from "@/features/board/components/BoardPostDetail"
import { BoardPostList } from "@/features/board/components/BoardPostList"

/**
 * The applicant's board lists posts of the terms the account is confirmed or a substitute in.
 * Opening a post shows it on its own page, with a way back to the list.
 */
export function BoardPage({
  postId,
  applicationId,
}: {
  postId?: string
  /** The application the applicant came from (the card in its detail): the way back leads there. */
  applicationId?: string
}) {
  const { t } = useTranslation("board")
  const query = useQuery({ ...boardQueryOptions(), enabled: !postId })
  const posts = query.data

  const events = new Set(posts?.map((post) => post.eventName))
  const eventName = events.size === 1 ? [...events][0] : undefined

  if (postId) {
    return (
      <div className="flex flex-col gap-4">
        <Seo title={t("title")} />
        <BackLink
          to={ROUTES.participant.board}
          search={{ applicationId }}
        >
          {t("backToList")}
        </BackLink>
        <BoardPostDetail postId={postId} />
      </div>
    )
  }

  return (
    <div className="flex flex-col gap-6">
      <Seo title={t("title")} />
      <BrandPageHeader
        title={t("title")}
        description={eventName}
        back={
          applicationId ? (
            <BackLink
              to={ROUTES.participant.application}
              params={{ applicationId }}
            >
              {t("backToApplication")}
            </BackLink>
          ) : (
            <BackLink to={ROUTES.participant.applications}>{t("back")}</BackLink>
          )
        }
      />
      {query.isError ? (
        <ErrorState
          title={t("loadFailed")}
          error={query.error}
          onRetry={() => {
            void query.refetch()
          }}
        />
      ) : !posts ? (
        <ListSkeleton />
      ) : posts.length === 0 ? (
        <EmptyState message={t("empty")} />
      ) : (
        <BoardPostList
          posts={posts}
          applicationId={applicationId}
          isShowingEvent={events.size > 1}
        />
      )}
    </div>
  )
}
