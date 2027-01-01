import { useTranslation } from "react-i18next"

/** "nar. 2011" on screen, just the year on paper where the column makes the meaning clear. */
export function BirthYear({ year }: { year: number }) {
  const { t } = useTranslation("events")
  return (
    <span className="shrink-0 text-sm text-muted-foreground print:text-black/70">
      <span className="print:hidden">{t("roomOverview.born", { year })}</span>
      <span className="hidden print:inline">{year}</span>
    </span>
  )
}
