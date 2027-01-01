import type { ComponentProps } from "react"
import { Link } from "@tanstack/react-router"
import { useTranslation } from "react-i18next"

import { ROUTES } from "@/app/routes"

import type { AccountAction } from "@/features/application-form/components/AccountBlock/lib/account-action"

type AccountActionLinkProps = Omit<ComponentProps<"a">, "href"> & {
  action: AccountAction
  kind: "newAccount" | "existingAccount"
}

/** The link of the account block; rendered as the button, so it passes the button's props on. */
export function AccountActionLink({ action, kind, ...props }: AccountActionLinkProps) {
  const { t } = useTranslation("applicationForm")
  switch (action.kind) {
    case "setPassword":
      return (
        <Link
          {...props}
          to={ROUTES.participant.setPassword}
        >
          {t("confirmation.account.setPassword")}
        </Link>
      )
    case "viewApplication":
      return (
        <Link
          {...props}
          to={ROUTES.participant.application}
          params={{ applicationId: action.applicationId }}
        >
          {t("confirmation.account.viewApplication")}
        </Link>
      )
    case "viewApplications":
      return (
        <Link
          {...props}
          to={ROUTES.participant.applications}
        >
          {t("confirmation.account.viewApplications")}
        </Link>
      )
    case "signIn":
      return (
        <Link
          {...props}
          to={ROUTES.participant.login}
        >
          {t(`confirmation.account.${kind}Action`)}
        </Link>
      )
  }
}
