import { useTranslation } from "react-i18next"

import { PendingButton } from "@/components/atoms/PendingButton"
import { ErrorState } from "@/components/molecules/ErrorState"
import { Button } from "@/components/ui/button"
import { DialogClose, DialogFooter } from "@/components/ui/dialog"
import {
  Form,
  FormControl,
  FormField,
  FormItem,
  FormLabel,
  FormMessage,
} from "@/components/ui/form"
import { Input } from "@/components/ui/input"
import { Textarea } from "@/components/ui/textarea"

import type { BoardTerm, OrganizerPost } from "@/features/board/api/board"
import { BoardPostTermsField } from "@/features/board/components/BoardPostDialog/BoardPostTermsField"
import { useBoardPostForm } from "@/features/board/components/BoardPostDialog/hooks/useBoardPostForm"
import { BODY_MAX, TITLE_MAX } from "@/features/board/components/BoardPostDialog/lib/post-form"

export function BoardPostForm({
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
  const { form, mutation, submit, isPending } = useBoardPostForm({ eventId, terms, post, onClose })

  return (
    <Form {...form}>
      <form
        noValidate
        className="flex flex-col gap-4"
        onSubmit={(event) => {
          void submit(event)
        }}
      >
        <fieldset
          disabled={isPending}
          className="flex min-w-0 flex-col gap-4"
        >
          <FormField
            control={form.control}
            name="title"
            render={({ field }) => (
              <FormItem>
                <FormLabel>{t("dialog.titleLabel")}</FormLabel>
                <FormControl>
                  <Input
                    {...field}
                    maxLength={TITLE_MAX}
                  />
                </FormControl>
                <FormMessage />
              </FormItem>
            )}
          />
          <FormField
            control={form.control}
            name="body"
            render={({ field }) => (
              <FormItem>
                <FormLabel>{t("dialog.bodyLabel")}</FormLabel>
                <FormControl>
                  <Textarea
                    {...field}
                    rows={6}
                    maxLength={BODY_MAX}
                  />
                </FormControl>
                <FormMessage />
              </FormItem>
            )}
          />
          <FormField
            control={form.control}
            name="termIds"
            render={({ field }) => (
              <BoardPostTermsField
                terms={terms}
                value={field.value}
                onChange={field.onChange}
              />
            )}
          />
        </fieldset>
        {mutation.isError ? (
          <ErrorState
            title={t("dialog.saveFailed")}
            error={mutation.error}
          />
        ) : null}
        <DialogFooter className={post ? undefined : "grid grid-cols-2 gap-3"}>
          <DialogClose asChild>
            <Button
              type="button"
              variant="outline"
              size="lg"
              disabled={isPending}
            >
              {t("dialog.cancel")}
            </Button>
          </DialogClose>
          <PendingButton
            isPending={isPending}
            type="submit"
            size="lg"
          >
            {t(post ? "dialog.save" : "dialog.add")}
          </PendingButton>
        </DialogFooter>
      </form>
    </Form>
  )
}
