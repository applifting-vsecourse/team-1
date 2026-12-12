import { useId } from "react"
import { useTranslation } from "react-i18next"

import { LanguageSwitcher } from "@/components/molecules/LanguageSwitcher"
import { ThemeSegmentedControl } from "@/components/molecules/ThemeSegmentedControl"

// Figma (Design system v2): Patička (veřejná) / Mobil · https://www.figma.com/design/6MuZPIqmrziZoZwyqEKsyK/Design-system-v2?node-id=28352-8551
export function PublicFooterPreferences() {
  const { t } = useTranslation()
  const themeLabelId = useId()

  return (
    <div className="flex items-start justify-between gap-4 text-sm md:hidden">
      <div className="space-y-1">
        <p className="font-medium">{t("language.label")}</p>
        <div className="rounded-control border border-border-strong">
          <LanguageSwitcher />
        </div>
      </div>
      <div className="space-y-1">
        <p
          id={themeLabelId}
          className="font-medium"
        >
          {t("theme.label")}
        </p>
        <ThemeSegmentedControl labelledBy={themeLabelId} />
      </div>
    </div>
  )
}
