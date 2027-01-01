import type { RefObject } from "react"
import { Plus } from "lucide-react"
import { useTranslation } from "react-i18next"

import { SectionActions, sectionMenuItemClassName } from "@/components/molecules/SectionActions"
import { ToolbarSelectTrigger } from "@/components/molecules/ToolbarSelectTrigger"
import { Button } from "@/components/ui/button"
import { DropdownMenuItem } from "@/components/ui/dropdown-menu"
import { Select, SelectContent, SelectItem } from "@/components/ui/select"
import { termDatesLine } from "@/lib/term-label"

import type { TermProgram } from "@/features/program/api/program"

/** Term selection and the actions on the term's program. */
export function ProgramToolbar({
  terms,
  termId,
  selectorRef,
  isMovePending,
  onTermChange,
  onCopy,
  onAdd,
}: {
  terms: TermProgram[]
  termId: string
  selectorRef: RefObject<HTMLButtonElement | null>
  isMovePending: boolean
  onTermChange: (termId: string) => void
  onCopy: () => void
  onAdd: () => void
}) {
  const { t } = useTranslation("program")
  return (
    <div className="flex flex-col gap-3 lg:flex-row lg:items-center">
      <Select
        value={termId}
        onValueChange={onTermChange}
      >
        <ToolbarSelectTrigger
          ref={selectorRef}
          label={t("termLabel")}
        />
        <SelectContent>
          {terms.map((item) => (
            <SelectItem
              key={item.termId}
              value={item.termId}
            >
              {termDatesLine({ ...item, name: item.termName })}
            </SelectItem>
          ))}
        </SelectContent>
      </Select>
      <SectionActions
        secondary={
          terms.length > 1 ? (
            <Button
              variant="outline"
              size="lg"
              disabled={isMovePending}
              onClick={onCopy}
            >
              {t("copy.open")}
            </Button>
          ) : undefined
        }
        menu={
          <DropdownMenuItem
            className={sectionMenuItemClassName}
            disabled={isMovePending}
            onSelect={onCopy}
          >
            {t("copy.open")}
          </DropdownMenuItem>
        }
        primary={
          <Button
            size="lg"
            onClick={onAdd}
          >
            <Plus aria-hidden />
            {t("add")}
          </Button>
        }
      />
    </div>
  )
}
