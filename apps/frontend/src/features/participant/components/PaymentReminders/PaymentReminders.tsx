import { useState } from "react"
import { useTranslation } from "react-i18next"

import { Button } from "@/components/ui/button"
import { Collapsible, CollapsibleContent, CollapsibleTrigger } from "@/components/ui/collapsible"

import type { MyApplication } from "@/features/participant/api/applications"
import { PaymentReminderCard } from "@/features/participant/components/PaymentReminders/PaymentReminderCard"
import { sortedPaymentReminders } from "@/features/participant/lib/payment-task"

// Figma: #763 / Upozornění sbalená / Desktop · https://www.figma.com/design/6MuZPIqmrziZoZwyqEKsyK/Design-system-v2?node-id=28044-10521
// Figma: #763 / Upozornění rozbalená / Desktop · https://www.figma.com/design/6MuZPIqmrziZoZwyqEKsyK/Design-system-v2?node-id=28044-11114
// Figma: #763 / Upozornění sbalená / Mobil · https://www.figma.com/design/6MuZPIqmrziZoZwyqEKsyK/Design-system-v2?node-id=28044-10904
// Figma: #763 / Upozornění rozbalená / Mobil · https://www.figma.com/design/6MuZPIqmrziZoZwyqEKsyK/Design-system-v2?node-id=28044-11430
export function PaymentReminders({ applications }: { applications: MyApplication[] }) {
  const { t } = useTranslation("participant")
  const [isExpanded, setExpanded] = useState(false)
  const reminders = sortedPaymentReminders(applications, new Date())
  const [first, ...more] = reminders
  if (!first) return null

  return (
    <Collapsible
      open={isExpanded}
      onOpenChange={setExpanded}
      className="flex flex-col gap-4"
    >
      <PaymentReminderCard
        reminder={first}
        isPrimary
      />
      {more.length > 0 && (
        <>
          <CollapsibleTrigger asChild>
            <Button
              variant="outline"
              size="lg"
              className="self-start px-4"
            >
              {isExpanded
                ? t("list.hidePaymentReminders")
                : t("list.showMorePaymentReminders", { count: more.length })}
            </Button>
          </CollapsibleTrigger>
          <CollapsibleContent>
            <div className="flex flex-col gap-4">
              {more.map((reminder) => (
                <PaymentReminderCard
                  key={reminder.application.id}
                  reminder={reminder}
                />
              ))}
            </div>
          </CollapsibleContent>
        </>
      )}
    </Collapsible>
  )
}
