import { AccountType } from "@/shared/auth/domain/identity"

export type RequirementsChanges = {
  roommateWishesChanged: boolean
  individualAccommodationChanged: boolean
}

export type LockedRequirementsWarning = RequirementsChanges & { id: string }

export type RequirementsWarningReference = {
  applicationTermId: string
  warningId: string
}

export function mergeRequirementsChanges(
  current: RequirementsChanges,
  pending: RequirementsChanges | undefined,
): RequirementsChanges {
  return {
    roommateWishesChanged: current.roommateWishesChanged || pending?.roommateWishesChanged === true,
    individualAccommodationChanged:
      current.individualAccommodationChanged || pending?.individualAccommodationChanged === true,
  }
}

type RoomWishes = { names: string[]; noRoomWishes: boolean }

export function roomWishesChanged(previous: RoomWishes, current: RoomWishes): boolean {
  return (
    previous.noRoomWishes !== current.noRoomWishes ||
    previous.names.length !== current.names.length ||
    previous.names.some((name, index) => name !== current.names[index])
  )
}

export function accommodationRequirementsChanged(fields: readonly string[]): boolean {
  return fields.includes("individualAccommodation") || fields.includes("accommodationRequest")
}

export type WarningMember = { id: string; accountType: AccountType }

export function warningRecipients(members: WarningMember[]): string[] {
  return members.filter(({ accountType }) => accountType === "ORGANIZER").map(({ id }) => id)
}
