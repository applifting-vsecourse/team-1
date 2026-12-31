import { zodResolver } from "@hookform/resolvers/zod"
import { useMutation, useQueryClient } from "@tanstack/react-query"
import { useForm } from "react-hook-form"
import { useTranslation } from "react-i18next"

import { notify } from "@/lib/notify"

import {
  boardKeys,
  savePost,
  type BoardTerm,
  type OrganizerPost,
  type PostInput,
} from "@/features/board/api/board"
import {
  createPostSchema,
  postFormDefaults,
} from "@/features/board/components/BoardPostDialog/lib/post-form"

export function useBoardPostForm({
  eventId,
  terms,
  post,
  onClose,
}: {
  eventId: string
  terms: BoardTerm[]
  post?: OrganizerPost
  onClose: () => void
}) {
  const { t } = useTranslation("board")
  const client = useQueryClient()
  const schema = createPostSchema({
    titleRequired: t("dialog.titleRequired"),
    bodyRequired: t("dialog.bodyRequired"),
    tooLong: t("dialog.tooLong"),
    termsRequired: t("dialog.termsRequired"),
  })
  const form = useForm<PostInput>({
    resolver: zodResolver(schema),
    defaultValues: postFormDefaults(terms, post),
  })
  const mutation = useMutation({
    mutationFn: (values: PostInput) => savePost(eventId, values, post?.id),
    onSuccess: () => client.invalidateQueries({ queryKey: boardKeys.all() }),
  })
  const submit = form.handleSubmit(async (values) => {
    try {
      await mutation.mutateAsync(values)
    } catch {
      return
    }
    notify.success(t(post ? "dialog.saved" : "dialog.added"))
    onClose()
  })

  return { form, mutation, submit, isPending: mutation.isPending || form.formState.isSubmitting }
}
