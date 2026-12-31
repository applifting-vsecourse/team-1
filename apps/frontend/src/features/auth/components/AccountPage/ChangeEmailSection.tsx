import type { Ref } from "react"
import { useTranslation } from "react-i18next"

import { SettingsRow } from "@/components/molecules/SettingsRows"
import { Button } from "@/components/ui/button"

import type { SessionUser } from "@/features/auth/api/authSessionQueryOptions"
import { ChangeEmailEditor } from "@/features/auth/components/AccountPage/ChangeEmailEditor"

type ChangeEmailSectionProps = {
  user: SessionUser
  isOpen: boolean
  triggerRef: Ref<HTMLButtonElement>
  onOpen: () => void
  onClose: () => void
  onDirtyChange: (isDirty: boolean) => void
}

// Figma (Design system v2): Nastavení účtu · změna e-mailu · sbaleno · https://www.figma.com/design/6MuZPIqmrziZoZwyqEKsyK/Design-system-v2?node-id=28355-39335 (360 px: 28355-39498)
export function ChangeEmailSection({
  user,
  isOpen,
  triggerRef,
  onOpen,
  onClose,
  onDirtyChange,
}: ChangeEmailSectionProps) {
  const { t } = useTranslation("auth")

  return isOpen ? (
    <ChangeEmailEditor
      user={user}
      onClose={onClose}
      onDirtyChange={onDirtyChange}
    />
  ) : (
    <SettingsRow
      label={t("account.email")}
      value={user.email}
      action={
        <Button
          ref={triggerRef}
          type="button"
          variant="ghost"
          aria-label={t("changeEmail.start")}
          onClick={onOpen}
        >
          {t("account.change")}
        </Button>
      }
    />
  )
}
