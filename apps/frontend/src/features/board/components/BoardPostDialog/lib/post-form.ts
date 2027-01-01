import { z } from "zod"

import type { BoardTerm, OrganizerPost, PostInput } from "@/features/board/api/board"

export const TITLE_MAX = 120
export const BODY_MAX = 5000

export const createPostSchema = (messages: {
  titleRequired: string
  bodyRequired: string
  tooLong: string
  termsRequired: string
}) =>
  z.object({
    title: z.string().trim().min(1, messages.titleRequired).max(TITLE_MAX, messages.tooLong),
    body: z.string().trim().min(1, messages.bodyRequired).max(BODY_MAX, messages.tooLong),
    termIds: z.array(z.string()).min(1, messages.termsRequired),
  })

/** A new post is shown for all terms. */
export function postFormDefaults(terms: BoardTerm[], post?: OrganizerPost): PostInput {
  return {
    title: post?.title ?? "",
    body: post?.body ?? "",
    // A term the post had and the event has since cancelled is no longer offered.
    termIds: post
      ? post.terms.map((term) => term.id).filter((id) => terms.some((term) => term.id === id))
      : terms.map((term) => term.id),
  }
}
