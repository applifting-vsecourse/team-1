import { useMutation, useQueryClient } from "@tanstack/react-query"

import { applicationsKeyOf } from "@/lib/queryKeys"

import { saveRoomWishes, type WriterRole } from "@/features/participant/api/applications"

export function useSaveWishes({
  applicationId,
  termId,
  writer,
  onSaved,
}: {
  applicationId: string
  termId: string
  writer: WriterRole
  onSaved: () => void
}) {
  const client = useQueryClient()
  return useMutation({
    mutationFn: (next: string[]) => saveRoomWishes(applicationId, termId, next, false, writer),
    onSuccess: async () => {
      await client.invalidateQueries({ queryKey: applicationsKeyOf(writer) })
      onSaved()
    },
  })
}
