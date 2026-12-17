import { useState } from "react"
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query"
import { Plus } from "lucide-react"
import { useTranslation } from "react-i18next"

import { BrandDivider } from "@/components/atoms/BrandDivider"
import { ErrorState } from "@/components/molecules/ErrorState"
import { LoadingState } from "@/components/molecules/LoadingState"
import { Button } from "@/components/ui/button"
import { notify } from "@/lib/notify"

import {
  cancelInvitation,
  organizersKeys,
  organizersQueryOptions,
  type Member,
} from "@/features/organizers/api/organizers"

import { InviteOrganizerDialog } from "./InviteOrganizerDialog"
import { OrganizerList } from "./OrganizerList"
import { RemoveOrganizerDialog } from "./RemoveOrganizerDialog"

// Figma (Design system v2): #11 / Organizátoři · pozvánka odeslána / Desktop · https://www.figma.com/design/6MuZPIqmrziZoZwyqEKsyK/Design-system-v2?node-id=28331-238332
// Figma (Design system v2): #11 / Organizátoři · pozvánka odeslána / Mobil · https://www.figma.com/design/6MuZPIqmrziZoZwyqEKsyK/Design-system-v2?node-id=28331-238458
// Figma (Design system v2): #11 / Organizátoři · seznam / Desktop · https://www.figma.com/design/6MuZPIqmrziZoZwyqEKsyK/Design-system-v2?node-id=28331-225419
// Figma (Design system v2): #11 / Organizátoři · seznam / Mobil · https://www.figma.com/design/6MuZPIqmrziZoZwyqEKsyK/Design-system-v2?node-id=28331-226196
export function Organizers({
  organizationId,
  organizationName,
  currentUserId,
}: {
  organizationId: string
  organizationName: string
  currentUserId: string
}) {
  const { t } = useTranslation("organizers")
  const client = useQueryClient()
  const [isInviting, setIsInviting] = useState(false)
  const [removed, setRemoved] = useState<Member | null>(null)
  const [newInvitationId, setNewInvitationId] = useState<string>()
  const { data, error, isPending, refetch } = useQuery(organizersQueryOptions(organizationId))
  const refresh = () => client.invalidateQueries({ queryKey: organizersKeys.list(organizationId) })
  const cancel = useMutation({
    mutationFn: (id: string) => cancelInvitation(organizationId, id),
    onSuccess: async () => {
      await refresh()
      notify.success(t("cancelled"))
    },
    onError: (failure) => notify.error(failure.message),
  })

  return (
    <>
      <header className="grid gap-x-4 gap-y-3 md:grid-cols-[1fr_auto]">
        <div className="flex min-w-0 flex-col gap-1">
          <h1 className="text-3xl/10 font-bold">{t("title")}</h1>
          <p className="text-sm break-words text-muted-foreground">{organizationName}</p>
        </div>
        {/* Under the divider on a phone, at the right of the heading from `md`. */}
        <Button
          size="lg"
          className="order-last mt-1 h-12 w-full md:order-none md:mt-0 md:w-auto md:self-start"
          onClick={() => setIsInviting(true)}
        >
          <Plus aria-hidden />
          {t("invite")}
        </Button>
        <BrandDivider className="md:col-span-2" />
      </header>
      {isPending ? <LoadingState /> : null}
      {error ? (
        <ErrorState
          title={t("loadFailed")}
          error={error}
          onRetry={() => void refetch()}
        />
      ) : null}
      {data ? (
        <OrganizerList
          // The signed-in person first, as drawn.
          members={[...data.members].sort(
            (a, b) => Number(b.userId === currentUserId) - Number(a.userId === currentUserId),
          )}
          invitations={data.invitations}
          currentUserId={currentUserId}
          highlightedId={newInvitationId}
          onRemove={setRemoved}
          onCancel={(id) => cancel.mutate(id)}
        />
      ) : null}
      {isInviting ? (
        <InviteOrganizerDialog
          organizationId={organizationId}
          onClose={() => setIsInviting(false)}
          onInvited={({ id }) => setNewInvitationId(id)}
        />
      ) : null}
      {removed ? (
        <RemoveOrganizerDialog
          organizationId={organizationId}
          member={removed}
          onClose={() => setRemoved(null)}
        />
      ) : null}
    </>
  )
}
