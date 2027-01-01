import { describe, expect, it } from "vitest"

import type { OrganizerPost } from "@/features/board/api/board"
import {
  createPostSchema,
  postFormDefaults,
  TITLE_MAX,
} from "@/features/board/components/BoardPostDialog/lib/post-form"

const terms = [
  { id: "a", name: null, startsOn: "2027-07-01", endsOn: "2027-07-07" },
  { id: "b", name: null, startsOn: "2027-08-01", endsOn: "2027-08-07" },
]

describe("postFormDefaults", () => {
  it("ticks every term of a new post", () => {
    expect(postFormDefaults(terms)).toEqual({ title: "", body: "", termIds: ["a", "b"] })
  })

  it("drops the terms of a post that the event no longer offers", () => {
    const post = {
      id: "p",
      title: "Title",
      body: "Body",
      createdAt: "2027-01-01T00:00:00.000Z",
      terms: [terms[1], { ...terms[0], id: "cancelled" }],
    } as OrganizerPost

    expect(postFormDefaults(terms, post)).toEqual({ title: "Title", body: "Body", termIds: ["b"] })
  })
})

describe("createPostSchema", () => {
  const schema = createPostSchema({
    titleRequired: "title",
    bodyRequired: "body",
    tooLong: "long",
    termsRequired: "terms",
  })

  it("rejects blank and too long values", () => {
    const messages = schema
      .safeParse({ title: "x".repeat(TITLE_MAX + 1), body: "  ", termIds: [] })
      .error?.issues.map((issue) => issue.message)

    expect(messages).toEqual(["long", "body", "terms"])
  })
})
