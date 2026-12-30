import { Lock } from "lucide-react"
import { useTranslation } from "react-i18next"

import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert"

// Figma: Pokoj je zamčený · https://www.figma.com/design/6MuZPIqmrziZoZwyqEKsyK/Design-system-v2?node-id=28331-236358 (mobile 28331-236884)
export function TeamRoomLockNotice({ names }: { names: string[] }) {
  const { t, i18n } = useTranslation("events")
  if (names.length === 0) return null
  const room = new Intl.ListFormat(i18n.resolvedLanguage).format(names)
  const isMultiple = names.length > 1
  return (
    <Alert>
      <Lock aria-hidden />
      <AlertTitle>
        {t(isMultiple ? "roomLock.multipleTitle" : "roomLock.title", { room })}
      </AlertTitle>
      <AlertDescription>
        {t(isMultiple ? "roomLock.multipleRetained" : "roomLock.retained", { room })}
      </AlertDescription>
    </Alert>
  )
}
