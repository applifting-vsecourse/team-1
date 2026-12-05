import { useRef, useState } from "react"
import { Download } from "lucide-react"
import { useTranslation } from "react-i18next"
import type { SheetData } from "write-excel-file/browser"

import { sectionMenuItemClassName } from "@/components/molecules/SectionActions"
import { Button } from "@/components/ui/button"
import { DropdownMenuItem } from "@/components/ui/dropdown-menu"
import { notify } from "@/lib/notify"

type Sheet = { sheet: string; headers: string[]; rows: SheetData }

export function useSpreadsheetExport(
  fileName: string,
  getSheets: () => Sheet[] | Promise<Sheet[]>,
  isDisabled = false,
) {
  const { t } = useTranslation("common")
  const running = useRef(false)
  const [isExporting, setIsExporting] = useState(false)

  async function download() {
    if (isDisabled || running.current) return
    running.current = true
    setIsExporting(true)
    try {
      const [sheets, { default: writeXlsxFile }] = await Promise.all([
        getSheets(),
        import("write-excel-file/browser"),
      ])
      await writeXlsxFile(
        sheets.map(({ sheet, headers, rows }) => ({
          sheet,
          columns: headers.map((header) => ({ width: Math.max(16, header.length + 2) })),
          data: [headers.map((value) => ({ value, fontWeight: "bold" as const })), ...rows],
        })),
      ).toFile(`${fileName}.xlsx`)
      notify.success(t("spreadsheetExport.success"))
    } catch {
      notify.error(t("spreadsheetExport.failed"))
    } finally {
      running.current = false
      setIsExporting(false)
    }
  }

  return {
    button: (
      <Button
        type="button"
        variant="outline"
        size="lg"
        disabled={isDisabled || isExporting}
        onClick={() => void download()}
      >
        <Download aria-hidden />
        {t("spreadsheetExport.action")}
      </Button>
    ),
    menuItem: (
      <DropdownMenuItem
        className={sectionMenuItemClassName}
        disabled={isDisabled || isExporting}
        onSelect={() => void download()}
      >
        {t("spreadsheetExport.action")}
      </DropdownMenuItem>
    ),
  }
}
