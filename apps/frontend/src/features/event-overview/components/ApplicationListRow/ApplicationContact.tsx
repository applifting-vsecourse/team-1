import { useTranslation } from "react-i18next"

import { formatDate } from "@/lib/date"

import type { ListedApplication } from "@/features/event-overview/api/applications"

/** What the opened row adds about the person: birth date, gender and the ways to reach them. */
export function ApplicationContact({ application }: { application: ListedApplication }) {
  const { t } = useTranslation("eventOverview")
  return (
    <>
      <p>
        {formatDate(application.birthDate)} ·{" "}
        {t(application.gender === "FEMALE" ? "applications.female" : "applications.male")}
      </p>
      <p>{application.email}</p>
      {application.phone && (
        <a
          className="text-link underline"
          href={`tel:${application.phone.replace(/\s/g, "")}`}
        >
          {application.phone}
        </a>
      )}
    </>
  )
}
