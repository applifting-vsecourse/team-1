import { createFileRoute, useLocation } from "@tanstack/react-router"

import { RequestPasswordReset } from "@/features/auth/components/RequestPasswordReset"

import type {} from "@/features/auth/lib/password-reset-history-state"

export const Route = createFileRoute("/organizer/forgot-password")({
  component: ForgotPasswordRoute,
})

function ForgotPasswordRoute() {
  const initialEmail = useLocation({ select: ({ state }) => state.recoveryEmail })
  return <RequestPasswordReset initialEmail={initialEmail} />
}
