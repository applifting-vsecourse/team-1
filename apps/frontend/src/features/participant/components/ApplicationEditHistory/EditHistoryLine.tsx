import { useTranslation } from "react-i18next"

import { formatDateTime } from "@/lib/date"

import type { EditableApplication } from "@/features/participant/api/applicationEdit"

const isAccommodation = (field: string) =>
  field === "accommodationRequest" || field === "individualAccommodation"

export function EditHistoryLine({ change }: { change: EditableApplication["history"][number] }) {
  const { t } = useTranslation("participant")
  const fields = change.changedFields
  const hasAccommodationChanges = fields.some(isAccommodation)
  const hasPersonalChanges = fields.some((field) =>
    ["firstName", "lastName", "birthDate", "pronouns"].includes(field),
  )
  const hasContactChanges = fields.includes("phone")
  const kinds = [
    hasPersonalChanges && t("edit.historyPersonal"),
    hasContactChanges && t("edit.historyContact"),
    hasAccommodationChanges && t("edit.historyAccommodation"),
  ].filter(Boolean)
  const description =
    hasAccommodationChanges && fields.filter((field) => !isAccommodation(field)).join() === "phone"
      ? t("edit.historyContactAccommodation")
      : t("edit.historyOther", { fields: kinds.join(", ") })
  return (
    <li className="flex flex-col gap-4 text-sm">
      <p>
        {formatDateTime(change.createdAt)} · {change.authorName}
      </p>
      <p>{description}</p>
    </li>
  )
}
