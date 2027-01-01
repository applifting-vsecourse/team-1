import { Link } from "@tanstack/react-router"
import { Plus } from "lucide-react"
import { useTranslation } from "react-i18next"

import { ROUTES } from "@/app/routes"
import { Button } from "@/components/ui/button"
import { cn } from "@/lib/utils"

export function CreateEventButton({ className }: { className?: string }) {
  const { t } = useTranslation("events")

  return (
    <Button
      asChild
      size="lg"
      className={cn("shrink-0", className)}
    >
      <Link to={ROUTES.organizer.newEvent}>
        <Plus aria-hidden />
        {t("list.create")}
      </Link>
    </Button>
  )
}
