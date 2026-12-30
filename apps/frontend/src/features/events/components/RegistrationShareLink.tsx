import { useId, useState } from "react"
import { useTranslation } from "react-i18next"

import { CopyButton } from "@/components/atoms/CopyButton"
import { Button } from "@/components/ui/button"
import { Card } from "@/components/ui/card"
import { Input } from "@/components/ui/input"

// Figma: Přehled · přihlášky spuštěné, odkaz · https://www.figma.com/design/6MuZPIqmrziZoZwyqEKsyK/Design-system-v2?node-id=28129-29239
// Figma: Přehled · pozastaveno · https://www.figma.com/design/6MuZPIqmrziZoZwyqEKsyK/Design-system-v2?node-id=28331-233089 (mobile 28331-233188)
export function RegistrationShareLink({ link, isPaused }: { link: string; isPaused: boolean }) {
  const { t } = useTranslation("events")
  const headingId = useId()
  const [isCopied, setIsCopied] = useState(false)

  return (
    <Card className="gap-3 p-4">
      <h2
        id={headingId}
        className="font-semibold tracking-tight"
      >
        {t(isPaused ? "overview.ready.pausedTitle" : "overview.ready.title")}
      </h2>
      <div className="flex flex-col gap-2 sm:flex-row sm:items-center">
        <Input
          readOnly
          aria-labelledby={headingId}
          value={link.replace(/^https?:\/\//, "")}
          className="text-ellipsis focus:text-clip sm:flex-1"
          onFocus={(event) => event.currentTarget.select()}
        />
        <CopyButton
          value={link}
          label={t("overview.copyLink")}
          successMessage={t("overview.copied")}
          errorMessage={t("overview.copyFailed")}
          onCopyResult={setIsCopied}
          showLabel
          showIcon={false}
          variant="outline"
          size="lg"
        />
        <Button
          asChild
          variant="ghost"
          size="lg"
        >
          <a
            href={link}
            target="_blank"
            rel="noreferrer"
          >
            {t("overview.openPage")}
          </a>
        </Button>
      </div>
      {isCopied && <p className="text-sm text-primary">{t("overview.copiedHint")}</p>}
    </Card>
  )
}
