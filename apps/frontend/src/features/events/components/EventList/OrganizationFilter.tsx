import { useTranslation } from "react-i18next"

import { Button } from "@/components/ui/button"
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select"

/** From lg the organization is a Select without a label above it (Figma F5): its value names it. */
export function OrganizationFilter({
  organizations,
  organizationId,
  onChange,
}: {
  organizations: Map<string, string>
  organizationId: string
  onChange: (organizationId: string) => void
}) {
  const { t } = useTranslation("events")
  return (
    <div className="hidden items-center gap-3 lg:flex">
      <Select
        value={organizationId}
        onValueChange={onChange}
      >
        <SelectTrigger
          aria-label={t("list.organizationFilter")}
          className="w-60 text-start"
        >
          <SelectValue />
        </SelectTrigger>
        <SelectContent>
          <SelectItem value="all">{t("list.organizationAll")}</SelectItem>
          {Array.from(organizations, ([id, name]) => (
            <SelectItem
              key={id}
              value={id}
            >
              {name}
            </SelectItem>
          ))}
        </SelectContent>
      </Select>
      {organizationId === "all" ? null : (
        <Button
          type="button"
          variant="ghost"
          className="shrink-0"
          onClick={() => onChange("all")}
        >
          {t("list.clearOrganization")}
        </Button>
      )}
    </div>
  )
}
