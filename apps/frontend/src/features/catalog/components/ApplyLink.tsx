import type { ComponentProps } from "react"
import { Link } from "@tanstack/react-router"
import { useTranslation } from "react-i18next"

import { ROUTES } from "@/app/routes"

type ApplyLinkProps = Omit<ComponentProps<"a">, "href" | "children"> & { publicToken: string }

/** To the application form; passes on the rest, so a `Button asChild` can style it. */
export function ApplyLink({ publicToken, ...props }: ApplyLinkProps) {
  const { t } = useTranslation("catalog")

  return (
    <Link
      {...props}
      to={ROUTES.applicationForm}
      params={{ token: publicToken }}
    >
      {t("event.apply")}
    </Link>
  )
}
