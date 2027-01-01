import { Plus } from "lucide-react"
import { useTranslation } from "react-i18next"

import { SelectedLabel } from "@/components/atoms/SelectedLabel"
import { SectionActions } from "@/components/molecules/SectionActions"
import { ViewToggleGroup, ViewToggleGroupItem } from "@/components/molecules/ViewToggleGroup"
import { Button } from "@/components/ui/button"

import type { useTransportSpreadsheetExport } from "@/features/transport/components/TransportList/hooks/useTransportSpreadsheetExport"

type TransportToolbarProps = {
  view: string
  onViewChange: (view: string) => void
  spreadsheet: ReturnType<typeof useTransportSpreadsheetExport>
  /** Missing while the term has no transport: its empty state offers the first one. */
  onAdd?: () => void
}

export function TransportToolbar({
  view,
  onViewChange,
  spreadsheet,
  onAdd,
}: TransportToolbarProps) {
  const { t } = useTranslation("transport")

  return (
    <div className="flex flex-col gap-3 lg:flex-row lg:items-center">
      <ViewToggleGroup
        isGrid
        aria-label={t("views.label")}
        value={view}
        onValueChange={(value) => {
          if (value) onViewChange(value)
        }}
      >
        <ViewToggleGroupItem value="connections">{t("views.connections")}</ViewToggleGroupItem>
        <ViewToggleGroupItem value="participants">{t("views.participants")}</ViewToggleGroupItem>
        <ViewToggleGroupItem value="stay">
          <span className="text-center whitespace-normal">
            <SelectedLabel>{t("views.stay")}</SelectedLabel>
          </span>
        </ViewToggleGroupItem>
      </ViewToggleGroup>
      {view === "connections" ? (
        <SectionActions
          secondary={spreadsheet.button}
          menu={spreadsheet.menuItem}
          primary={
            onAdd ? (
              <Button
                size="lg"
                onClick={onAdd}
              >
                <Plus aria-hidden />
                {t("add")}
              </Button>
            ) : null
          }
        />
      ) : null}
    </div>
  )
}
