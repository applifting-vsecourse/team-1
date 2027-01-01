import { useEffect, type RefObject } from "react"
import { Search } from "lucide-react"
import { useTranslation } from "react-i18next"

import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"

export function ApplicationsSearchField({
  inputRef,
  value,
  onChange,
}: {
  inputRef: RefObject<HTMLInputElement | null>
  value: string | undefined
  onChange: (value: string | undefined) => void
}) {
  const { t } = useTranslation("eventOverview")
  // The field is uncontrolled; a search changed elsewhere (a cleared filter, the back button) is written into it.
  useEffect(() => {
    if (inputRef.current) inputRef.current.value = value ?? ""
  }, [inputRef, value])
  return (
    <form
      id="term-waitlist"
      role="search"
      aria-label={t("applications.search")}
      className="relative min-w-0 flex-1 lg:flex-none"
      onSubmit={(event) => event.preventDefault()}
    >
      <Label
        className="sr-only"
        htmlFor="applications-search"
      >
        {t("applications.search")}
      </Label>
      <Search
        aria-hidden
        className="pointer-events-none absolute top-1/2 left-4 size-5 -translate-y-1/2 text-muted-foreground"
      />
      <Input
        ref={inputRef}
        id="applications-search"
        name="q"
        type="search"
        maxLength={100}
        defaultValue={value ?? ""}
        placeholder={t("applications.searchPlaceholder")}
        className="h-control w-full py-0 pl-control lg:w-56"
        onChange={(event) => {
          const q = event.target.value.trim()
          onChange(q === "" ? undefined : q)
        }}
      />
    </form>
  )
}
