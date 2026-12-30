import { useId } from "react"
import { Trans, useTranslation } from "react-i18next"

import { ROUTES } from "@/app/routes"

// Figma (Design system v2): #1209 Přihláška · odkaz v textu souhlasu · https://www.figma.com/design/6MuZPIqmrziZoZwyqEKsyK/Design-system-v2?node-id=28377-96629 (mobile 28377-96677)
/** The consent sentence with the policy linked inside the checkbox's label; a link never ticks the box. */
export function ConsentText() {
  const { t } = useTranslation("applicationForm")
  const newTabId = useId()
  return (
    <span>
      <Trans
        t={t}
        i18nKey="form.consent"
        components={{
          policy: (
            // Trans fills the link with the tagged part of the sentence.
            // eslint-disable-next-line jsx-a11y/anchor-has-content
            <a
              href={ROUTES.privacyPolicy}
              target="_blank"
              rel="noreferrer"
              aria-describedby={newTabId}
              className="rounded-sm text-link underline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring"
            />
          ),
        }}
      />
      {/* Hidden, so it describes the link without becoming part of the checkbox's name. */}
      <span
        id={newTabId}
        hidden
      >
        {t("form.consentPolicyNewTab")}
      </span>
    </span>
  )
}
