import { useTranslation } from "react-i18next"

import { RowText } from "@/components/molecules/RowText"

import type { OrganizationContact as OrganizationContactData } from "@/features/participant/api/applications"
import { toTelHref } from "@/features/participant/lib/format"

type OrganizationContactProps = { contact: OrganizationContactData }

const linkClass =
  "w-fit underline wrap-anywhere focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring"

/** Who to call or write to about the event: the organization, its e-mail and phone. A missing line is left out; with neither e-mail nor phone a note says the contact isn't published (D-092). */
// Figma (Design system v2): #633 Moje přihláška (přihlašovatel) · Údaje účastníka · https://www.figma.com/design/6MuZPIqmrziZoZwyqEKsyK/Design-system-v2?node-id=28045-14684 (360 px: 28045-15271)
export function OrganizationContact({ contact }: OrganizationContactProps) {
  const { t } = useTranslation("participant")

  return (
    <div className="flex min-h-14 flex-col justify-center gap-1 px-4 py-2">
      <RowText
        title={t("contact.title")}
        description={contact.name}
      />
      {!contact.email && !contact.phone ? (
        <p className="text-sm text-muted-foreground">{t("contact.none")}</p>
      ) : null}
      <div className="flex flex-wrap gap-x-4 text-sm">
        {contact.email ? (
          <a
            className={`${linkClass} text-link`}
            href={`mailto:${contact.email}`}
          >
            {contact.email}
          </a>
        ) : null}
        {contact.phone ? (
          <a
            className={linkClass}
            href={toTelHref(contact.phone)}
          >
            {contact.phone}
          </a>
        ) : null}
      </div>
    </div>
  )
}
