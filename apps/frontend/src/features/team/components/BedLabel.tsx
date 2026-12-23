import { useTranslation } from "react-i18next"

export function BedLabel({ roomName }: { roomName: string | null }) {
  const { t } = useTranslation("team")
  return roomName ? (
    <span>{t("list.room", { name: roomName })}</span>
  ) : (
    <span className="text-muted-foreground">{t("list.noBed")}</span>
  )
}
