import { useTranslation } from "react-i18next"

import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { MAX_NAME_LENGTH } from "@/lib/participant-schema"

/** One name field per wish. */
export function WishNameFields({
  idPrefix,
  names,
  onChange,
  isDisabled,
}: {
  idPrefix: string
  names: string[]
  onChange: (names: string[]) => void
  isDisabled?: boolean
}) {
  const { t } = useTranslation("participant")
  return names.map((name, index) => {
    const id = `${idPrefix}-${index}`
    return (
      <div
        key={id}
        className="flex flex-col gap-2"
      >
        <Label htmlFor={id}>{t("roomWishes.nameLabel", { n: index + 1 })}</Label>
        <Input
          disabled={isDisabled}
          id={id}
          value={name}
          maxLength={MAX_NAME_LENGTH}
          placeholder={t("roomWishes.placeholder")}
          onChange={(event) =>
            onChange(names.map((item, i) => (i === index ? event.target.value : item)))
          }
        />
      </div>
    )
  })
}
