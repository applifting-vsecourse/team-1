import { createFileRoute } from "@tanstack/react-router"
import { z } from "zod"

import { ResetPasswordPage } from "./-ResetPasswordPage"

const searchSchema = z.object({
  token: z.string().optional().catch(undefined),
  error: z.string().optional().catch(undefined),
})

export const Route = createFileRoute("/reset-password")({
  validateSearch: searchSchema,
  component: ResetPasswordRoute,
})

function ResetPasswordRoute() {
  const { token, error } = Route.useSearch()
  return (
    <ResetPasswordPage
      key={token}
      token={error ? undefined : token}
    />
  )
}
