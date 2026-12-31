import type { ComponentProps } from "react"
import { Link } from "@tanstack/react-router"
import { useTranslation } from "react-i18next"

import { ROUTES } from "@/app/routes"

type MealOptionsLinkProps = Omit<ComponentProps<"a">, "href" | "children"> & { eventId: string }

/** To the meal options of the event; passes on the rest, so a button or a menu item can style it. */
export function MealOptionsLink({ eventId, ...props }: MealOptionsLinkProps) {
  const { t } = useTranslation("meals")

  return (
    <Link
      {...props}
      to={ROUTES.organizer.eventMealOptions}
      params={{ eventId }}
    >
      {t("kitchen.setUpOptions")}
    </Link>
  )
}
