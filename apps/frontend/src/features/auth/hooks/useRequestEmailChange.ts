import { useEffect, useRef } from "react"
import { useMutation } from "@tanstack/react-query"
import { useTranslation } from "react-i18next"

import { apiErrorCode } from "@/lib/api-client"
import { notify } from "@/lib/notify"

import { requestEmailChange } from "@/features/auth/api/emailChange"

export function useRequestEmailChange() {
  const { t } = useTranslation(["auth", "errors"])
  const editorOpen = useRef(true)
  useEffect(() => {
    editorOpen.current = true
    return () => {
      editorOpen.current = false
    }
  }, [])

  return useMutation({
    mutationFn: (newEmail: string) => requestEmailChange(newEmail),
    onSuccess: (_, email) => {
      if (!editorOpen.current) {
        notify.success(
          t("changeEmail.pending.title"),
          t("changeEmail.pending.description", { email }),
        )
      }
    },
    onError: (error) => {
      if (editorOpen.current) return
      const code = apiErrorCode(error)
      notify.error(
        t(code === "EMAIL_DELIVERY_FAILED" || code === "EMAIL_TAKEN" ? code : "UNKNOWN", {
          ns: "errors",
        }),
      )
    },
  })
}
