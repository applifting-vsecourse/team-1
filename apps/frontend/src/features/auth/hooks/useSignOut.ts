import { useMutation, useQueryClient } from "@tanstack/react-query"
import { useNavigate, useRouter } from "@tanstack/react-router"
import { useTranslation } from "react-i18next"

import { ROUTES } from "@/app/routes"
import { authKeys } from "@/lib/auth-keys"
import { notify } from "@/lib/notify"

import { authClient } from "@/features/auth/lib/auth-client"

/**
 * Signs out and leaves for the landing page, or for `to` with `search` (the 403 „Přihlásit se
 * jiným účtem“ goes to the organizer sign-in and back to the page afterwards).
 */
export function useSignOut({
  to = ROUTES.home,
  search,
}: { to?: string; search?: Record<string, string> } = {}) {
  const queryClient = useQueryClient()
  const navigate = useNavigate()
  const router = useRouter()
  const { t } = useTranslation("auth")

  const signOut = useMutation({
    mutationFn: async () => {
      const { error } = await authClient.signOut()
      if (error) throw new Error(error.message ?? "Sign out failed")
    },
    onSuccess: async () => {
      // Nothing of the previous account may linger in the cache.
      queryClient.clear()
      queryClient.setQueryData(authKeys.session(), null)
      await navigate(search ? { to, search, ignoreBlocker: true } : { to, ignoreBlocker: true })
    },
    // Sign-out is started from a menu, which has no form to show the error in.
    onError: () => notify.error(t("menu.signOutFailedTitle"), t("menu.signOutFailedDescription")),
  })
  // The session ends before the navigation, which then skips the blockers, so the pages with
  // unsaved changes are asked first. This is not part of the mutation: a blocker that is asked
  // again (browser Back with its dialog open) forgets the first question and never answers it, so
  // waiting inside the mutation would leave sign-out disabled. An unanswered ask is just dropped
  // and the next click asks anew.
  const askBlockers = async (): Promise<boolean> => {
    const { location } = router.history
    const nextLocation = {
      ...location,
      pathname: to,
      search: search ? `?${new URLSearchParams(search).toString()}` : "",
    }
    for (const blocker of router.history._getBlockers()) {
      const isBlocked = (await blocker.blockerFn({
        currentLocation: location,
        nextLocation,
        action: "PUSH",
      })) as boolean
      if (isBlocked) return true
    }
    return false
  }

  return {
    ...signOut,
    mutate: () => {
      if (signOut.isPending) return
      // A blocker that throws leaves the user where they are.
      void askBlockers().then(
        (isBlocked) => {
          if (!isBlocked) signOut.mutate()
        },
        () => undefined,
      )
    },
  }
}
