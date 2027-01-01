import { useId } from "react"
import { useTranslation } from "react-i18next"

import { Label } from "@/components/ui/label"
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select"

import type { Catalog } from "@/features/catalog/api/catalog"

const ALL = "all"

type OrganizationSelectProps = {
  organizations: Catalog["organizations"]
  /** Without one, all organizations are chosen. */
  organizationId: string | undefined
  onChange: (organizationId: string | undefined) => void
}

export function OrganizationSelect({
  organizations,
  organizationId,
  onChange,
}: OrganizationSelectProps) {
  const { t } = useTranslation("catalog")
  const selectId = useId()

  return (
    <div className="flex w-full flex-col gap-2 md:w-82">
      <Label htmlFor={selectId}>{t("list.organization")}</Label>
      <Select
        value={organizationId ?? ALL}
        onValueChange={(value) => onChange(value === ALL ? undefined : value)}
      >
        <SelectTrigger
          id={selectId}
          className="w-full"
        >
          <SelectValue />
        </SelectTrigger>
        <SelectContent>
          <SelectItem value={ALL}>{t("list.allOrganizations")}</SelectItem>
          {organizations.map((item) => (
            <SelectItem
              key={item.id}
              value={item.id}
            >
              {item.name}
            </SelectItem>
          ))}
        </SelectContent>
      </Select>
    </div>
  )
}
