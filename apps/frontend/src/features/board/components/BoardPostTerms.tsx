import { useTranslation } from "react-i18next"

import { termTitle } from "@/lib/term-label"

import type { OrganizerPostItem } from "@/features/board/api/board"
import { termsLabel } from "@/features/board/lib/post-label"

export function BoardPostTerms({ post }: { post: OrganizerPostItem }) {
  const { t } = useTranslation("board")
  if (post.terms.length <= 2) return termsLabel(post.terms, post.eventTermCount, t)
  return (
    <details>
      <summary className="cursor-pointer rounded-sm text-link focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring focus-visible:outline-solid">
        {t("admin.termCount", { count: post.terms.length })}
      </summary>
      <ul className="mt-2 flex max-h-48 flex-col gap-1 overflow-y-auto overscroll-contain">
        {post.terms.map((term) => (
          <li key={term.id}>{termTitle(term)}</li>
        ))}
      </ul>
    </details>
  )
}
