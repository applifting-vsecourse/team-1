import { useTranslation } from "react-i18next"

import { Checkbox } from "@/components/ui/checkbox"
import { Label } from "@/components/ui/label"

export function CatalogSection({
  isPublished,
  isRegistrationOpen,
  onChange,
}: {
  isPublished: boolean
  isRegistrationOpen: boolean
  onChange: (isPublished: boolean) => void
}) {
  const { t } = useTranslation("events")
  return (
    <section className="flex flex-col gap-4 border-t border-border pt-6">
      <h4 className="text-base font-semibold tracking-tight">{t("publicPage.catalogTitle")}</h4>
      <div className="flex items-center gap-3">
        <Checkbox
          id="public-page-published"
          checked={isPublished}
          onCheckedChange={(checked) => onChange(checked === true)}
        />
        <Label htmlFor="public-page-published">{t("publicPage.publish")}</Label>
      </div>
      {!isPublished && isRegistrationOpen ? (
        <p className="text-sm text-muted-foreground">{t("publicPage.directLinkHint")}</p>
      ) : null}
    </section>
  )
}
