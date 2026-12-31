import { createFileRoute } from "@tanstack/react-router"
import { Trans, useTranslation } from "react-i18next"

import { Seo } from "@/components/atoms/Seo"
import { BrandPageHeader } from "@/components/molecules/BrandPageHeader"
import { PublicLayout } from "@/components/templates/PublicLayout"
import { Alert, AlertDescription } from "@/components/ui/alert"
import { Card } from "@/components/ui/card"

import { usePublicHeader } from "@/features/auth/hooks/usePublicHeader"
import { POLICY_SECTIONS } from "@/features/privacy-policy/lib/policy-sections"

export const Route = createFileRoute("/privacy-policy")({
  component: PrivacyPolicy,
})

// Figma (Design system v2): Zásady zpracování osobních údajů · https://www.figma.com/design/6MuZPIqmrziZoZwyqEKsyK/Design-system-v2?node-id=15678-1189 (mobile 15678-1221)
function PrivacyPolicy() {
  const { t } = useTranslation("privacyPolicy")
  const publicHeader = usePublicHeader()

  return (
    <>
      <Seo title={t("title")} />
      <PublicLayout
        isFullWidth
        {...publicHeader}
        headerContentClassName="max-w-224"
      >
        <article className="mx-auto flex w-full max-w-reading flex-col gap-6 px-4 py-4 md:py-12">
          <BrandPageHeader
            title={t("title")}
            hasIllustration={false}
          />
          <p className="text-xs/5 text-muted-foreground">{t("effective")}</p>
          <Alert
            variant="warning"
            role="note"
          >
            <AlertDescription className="text-foreground">
              {t("studentProjectNotice")}
            </AlertDescription>
          </Alert>
          {POLICY_SECTIONS.map((section) => (
            <Card
              key={section.title}
              className="gap-3 p-5"
            >
              <h2 className="text-xl font-bold">{t(section.title)}</h2>
              {"bullets" in section ? (
                <ul className="list-disc space-y-2 pl-5">
                  {section.bullets.map((bullet) => (
                    <li key={bullet}>
                      <Trans
                        t={t}
                        i18nKey={bullet}
                      />
                    </li>
                  ))}
                </ul>
              ) : (
                <p>{t(section.paragraph)}</p>
              )}
            </Card>
          ))}
        </article>
      </PublicLayout>
    </>
  )
}
