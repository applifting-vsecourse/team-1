import { ChevronDown } from "lucide-react"
import { useFormContext } from "react-hook-form"
import { useTranslation } from "react-i18next"

import { Button } from "@/components/ui/button"
import { Collapsible, CollapsibleContent, CollapsibleTrigger } from "@/components/ui/collapsible"
import { FormControl, FormField, FormItem, FormLabel, FormMessage } from "@/components/ui/form"
import { Input } from "@/components/ui/input"
import { Textarea } from "@/components/ui/textarea"

import type { ProgramBlockInput } from "@/features/program/api/program"

// Figma: Seznam velkých dialogů a rozhodnutí · Blok programu · https://www.figma.com/design/6MuZPIqmrziZoZwyqEKsyK/Design-system-v2?node-id=28354-4838
export function ProgramBlockOptions({
  isOptionsOpen,
  setOptionsOpen,
  hasDefaultTimes,
}: {
  isOptionsOpen: boolean
  setOptionsOpen: (isOpen: boolean) => void
  hasDefaultTimes: boolean
}) {
  const { t } = useTranslation("program")
  const form = useFormContext<ProgramBlockInput>()
  return (
    <Collapsible
      open={isOptionsOpen}
      onOpenChange={setOptionsOpen}
    >
      <CollapsibleTrigger asChild>
        <Button
          type="button"
          variant="ghost"
          className="group justify-start px-0"
        >
          <ChevronDown
            aria-hidden
            className="group-data-[state=open]:rotate-180"
          />
          {t("moreOptions")}
        </Button>
      </CollapsibleTrigger>
      <CollapsibleContent className="flex flex-col gap-3 pt-2">
        <FormField
          control={form.control}
          name="place"
          render={({ field }) => (
            <FormItem>
              <FormLabel>{t("placeLabel")}</FormLabel>
              <FormControl>
                <Input
                  {...field}
                  maxLength={200}
                  placeholder={hasDefaultTimes ? t("placePlaceholder") : undefined}
                />
              </FormControl>
              <FormMessage />
            </FormItem>
          )}
        />
        <FormField
          control={form.control}
          name="description"
          render={({ field }) => (
            <FormItem>
              <FormLabel>{t("descriptionLabel")}</FormLabel>
              <FormControl>
                <Textarea
                  {...field}
                  rows={4}
                  maxLength={2000}
                  placeholder={hasDefaultTimes ? t("descriptionPlaceholder") : undefined}
                />
              </FormControl>
              <FormMessage />
            </FormItem>
          )}
        />
      </CollapsibleContent>
    </Collapsible>
  )
}
