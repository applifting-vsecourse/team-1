import type { RoomCapacity } from "@/modules/applications/domain/capacity"
import type { Gender } from "@/shared/domain/gender"

export type TeamTerm = { id: string; name: string | null; startsOn: string; endsOn: string }

export type TeamMealOption = { id: string; name: string }

/** The member's stay in one term and the room they sleep in during it. */
export type TeamMemberStay = {
  /** Identifies the stay when a bed is assigned. */
  teamMemberTermId: string
  termId: string
  roomId: string | null
  roomName: string | null
  roomIsLocked: boolean
}

export type TeamMember = {
  id: string
  updatedAt: Date
  name: string
  function: string
  email: string | null
  phone: string | null
  gender: Gender
  mealOptionIds: string[]
  allergies: string | null
  terms: TeamMemberStay[]
}

export type Team = {
  /** Terms that are not cancelled, by date. */
  terms: TeamTerm[]
  mealOptions: TeamMealOption[]
  members: TeamMember[]
}

export type TeamRoom = Pick<RoomCapacity, "gender" | "capacity" | "extraBeds"> & {
  id: string
  termId: string
  individual: boolean
  isLocked: boolean
  assignedCount: number
}

export type TeamBedStay = {
  isCancelled: boolean
  room: Pick<TeamRoom, "id" | "gender" | "individual" | "isLocked"> | null
}

export type TermBedState = {
  rooms: RoomCapacity[]
  confirmedGenders: Gender[]
}
