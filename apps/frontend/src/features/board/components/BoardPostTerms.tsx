import { ChevronDown } from "lucide-react"
import { useTranslation } from "react-i18next"

import { Button } from "@/components/ui/button"
import { Collapsible, CollapsibleContent, CollapsibleTrigger } from "@/components/ui/collapsible"
import { termTitle } from "@/lib/term-label"

import type { OrganizerPostItem } from "@/features/board/api/board"
import { termsLabel } from "@/features/board/lib/post-label"

export function BoardPostTerms({ post }: { post: OrganizerPostItem }) {
  const { t } = useTranslation("board")
  if (post.terms.length <= 2) return termsLabel(post.terms, post.eventTermCount, t)
  return (
    <Collapsible>
      <CollapsibleTrigger asChild>
        <Button
          variant="link"
          size="sm"
          className="group justify-start px-0 text-link"
        >
          <ChevronDown
            aria-hidden
            className="group-data-[state=open]:rotate-180"
          />
          {t("admin.termCount", { count: post.terms.length })}
        </Button>
      </CollapsibleTrigger>
      <CollapsibleContent>
        <ul className="mt-2 flex max-h-48 flex-col gap-1 overflow-y-auto overscroll-contain">
          {post.terms.map((term) => (
            <li key={term.id}>{termTitle(term)}</li>
          ))}
        </ul>
      </CollapsibleContent>
    </Collapsible>
  )
}
