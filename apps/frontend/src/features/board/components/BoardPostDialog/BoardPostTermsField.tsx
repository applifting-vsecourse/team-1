import { useTranslation } from "react-i18next"

import { CheckboxRow } from "@/components/molecules/CheckboxRow"
import { FormItem, FormMessage } from "@/components/ui/form"
import { termLine } from "@/lib/term-label"

import type { BoardTerm } from "@/features/board/api/board"

type BoardPostTermsFieldProps = {
  terms: BoardTerm[]
  value: string[]
  onChange: (termIds: string[]) => void
}

/** The terms the post is shown for, to be rendered inside its `FormField`. */
export function BoardPostTermsField({ terms, value, onChange }: BoardPostTermsFieldProps) {
  const { t } = useTranslation("board")

  return (
    <FormItem>
      <fieldset className="min-w-0">
        <legend className="mb-2 text-sm leading-5 font-medium">{t("dialog.termsLabel")}</legend>
        {terms.length > 1 ? (
          <CheckboxRow
            id="board-term-select-all"
            label={t("dialog.selectAllTerms")}
            checked={value.length === terms.length || (value.length > 0 ? "indeterminate" : false)}
            onCheckedChange={(checked) =>
              onChange(checked === true ? terms.map((term) => term.id) : [])
            }
          />
        ) : null}
        <div className="max-h-48 overflow-y-auto overscroll-contain rounded-md border border-border px-3">
          {terms.length === 0 ? (
            <p className="py-2 text-sm text-muted-foreground">{t("dialog.noTerms")}</p>
          ) : null}
          {terms.map((term) => (
            <CheckboxRow
              key={term.id}
              id={`board-term-${term.id}`}
              label={termLine(term)}
              checked={value.includes(term.id)}
              onCheckedChange={(isChecked) => {
                onChange(isChecked ? [...value, term.id] : value.filter((id) => id !== term.id))
              }}
            />
          ))}
        </div>
      </fieldset>
      <FormMessage />
    </FormItem>
  )
}
