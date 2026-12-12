import { ROUTES } from "@/app/routes"

import type { SessionUser } from "@/features/auth/api/authSessionQueryOptions"

/** Where a signed-in user belongs. The admin's area is the fee overview. */
export function accountHome(user: SessionUser) {
  switch (user.accountType) {
    case "ORGANIZER":
      return ROUTES.organizer.home
    case "PARTICIPANT":
      return user.mustSetPassword ? ROUTES.participant.setPassword : ROUTES.participant.applications
    case "ADMIN":
      return ROUTES.admin.fees
  }
}
