import { Plus } from "lucide-react"
import { useTranslation } from "react-i18next"

import { SectionActions, sectionMenuItemClassName } from "@/components/molecules/SectionActions"
import { Button } from "@/components/ui/button"
import { DropdownMenuItem } from "@/components/ui/dropdown-menu"

/**
 * Buttons above the terms: add one or a series, or tick some and change their price. Both states
 * are one SectionActions, so the focus stays on its button or menu when the state changes.
 */
export function TermListActions({
  isEditing,
  hasSelection,
  canEdit,
  onStartEditing,
  onFinishEditing,
  onChangePrice,
  onAdd,
  onAddSeries,
}: {
  isEditing: boolean
  hasSelection: boolean
  canEdit: boolean
  onStartEditing: () => void
  onFinishEditing: () => void
  onChangePrice: () => void
  onAdd: () => void
  onAddSeries: () => void
}) {
  const { t } = useTranslation("events")
  return isEditing ? (
    <SectionActions
      secondary={
        <Button
          size="lg"
          variant="outline"
          onClick={onFinishEditing}
        >
          {t("terms.batch.finishEditing")}
        </Button>
      }
      primary={
        <Button
          size="lg"
          disabled={!hasSelection}
          onClick={onChangePrice}
        >
          {t("terms.batch.changePrice")}
        </Button>
      }
      menu={
        <DropdownMenuItem
          className={sectionMenuItemClassName}
          onSelect={onFinishEditing}
        >
          {t("terms.batch.finishEditing")}
        </DropdownMenuItem>
      }
    />
  ) : (
    <SectionActions
      secondary={
        <>
          {canEdit ? (
            <Button
              size="lg"
              variant="outline"
              onClick={onStartEditing}
            >
              {t("terms.batch.editTerms")}
            </Button>
          ) : null}
          <Button
            size="lg"
            variant="outline"
            onClick={onAddSeries}
          >
            <Plus aria-hidden />
            {t("terms.batch.addSeries")}
          </Button>
        </>
      }
      primary={
        <Button
          size="lg"
          onClick={onAdd}
        >
          <Plus aria-hidden />
          {t("terms.add")}
        </Button>
      }
      menu={
        <>
          {canEdit ? (
            <DropdownMenuItem
              className={sectionMenuItemClassName}
              onSelect={onStartEditing}
            >
              {t("terms.batch.editTerms")}
            </DropdownMenuItem>
          ) : null}
          <DropdownMenuItem
            className={sectionMenuItemClassName}
            onSelect={onAddSeries}
          >
            {t("terms.batch.addSeries")}
          </DropdownMenuItem>
        </>
      }
    />
  )
}
