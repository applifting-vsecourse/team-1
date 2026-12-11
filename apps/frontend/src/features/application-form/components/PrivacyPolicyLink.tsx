import { useTranslation } from "react-i18next"

import { ROUTES } from "@/app/routes"
import { Button } from "@/components/ui/button"
import { cn } from "@/lib/utils"

export function PrivacyPolicyLink({ className }: { className?: string }) {
  const { t } = useTranslation("applicationForm")
  return (
    <Button
      asChild
      variant="link"
      size="lg"
      className={cn("self-start px-0 text-left whitespace-normal underline", className)}
    >
      <a
        href={ROUTES.privacyPolicy}
        target="_blank"
        rel="noreferrer"
      >
        <span>
          {t("form.consentPolicy")}
          <span className="sr-only"> ({t("form.consentPolicyNewTab")})</span>
        </span>
      </a>
    </Button>
  )
}
