import { organizerKeys, participantKeys } from "@/lib/queryKeys"

/** Keys of the participant feature, under the shared application roots (`lib/queryKeys.ts`). */
export const participantApplicationKeys = {
  changeOptions: (applicationId: string) =>
    [...participantKeys.application(applicationId), "change-options"] as const,
  edit: (applicationId: string) => [...participantKeys.application(applicationId), "edit"] as const,
  changeRequests: (applicationId: string) =>
    [...participantKeys.application(applicationId), "change-requests"] as const,
  changeRequestNotifications: () =>
    [...participantKeys.all(), "change-request-notifications"] as const,
  roomWishes: (applicationId: string, termId: string) =>
    [...participantKeys.application(applicationId), "room-wishes", termId] as const,
  arrangements: (applicationId: string) =>
    [...organizerKeys.application(applicationId), "arrangements"] as const,
}
