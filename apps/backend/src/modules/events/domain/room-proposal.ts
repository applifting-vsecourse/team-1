import { ApplicationTermStatus } from "@/modules/applications/domain/evaluation"
import { rejectAssignment } from "@/modules/events/domain/room-assignment"
import { Gender } from "@/shared/domain/gender"
import { normalizeName } from "@/shared/domain/room-wishes"

export type ProposalRoom = {
  id: string
  gender: Gender | null
  isLocked?: boolean
  /** Beds left without any extra bed: a proposal never overfills a room. */
  freeBeds: number
  /** Who sleeps there already; they are never moved, but they can be the person a wish names. */
  occupants: {
    applicationTermId: string
    firstName: string
    lastName: string
    individualAccommodation: boolean
  }[]
}

export type ProposalParticipant = {
  applicationTermId: string
  firstName: string
  lastName: string
  gender: Gender
  /** Asked to settle the accommodation individually (US-38): never proposed. */
  individualAccommodation: boolean
  /** Names they wish to room with (US-146), free text. */
  wishes: string[]
}

export type ProposalUnplacedReason = "INDIVIDUAL_ACCOMMODATION" | "NO_FREE_BED"

export type ProposalWish = {
  /** Who wished it; always somebody who got a bed in the proposal. */
  applicationTermId: string
  name: string
  /** People of the term the name stands for (usually one), so a client can re-check the wish. */
  matches: string[]
  fulfilled: boolean
}

export type ProposalPlacement = {
  applicationTermId: string
  roomId: string
  previousRoomId?: string
}

export type RoomProposal = {
  placements: ProposalPlacement[]
  unplaced: { applicationTermId: string; reason: ProposalUnplacedReason }[]
  wishes: ProposalWish[]
}

type ProposalOccupant = ProposalParticipant & {
  isConfirmed: boolean
  isLocked: boolean
}

export type RepeatProposalRoom = Omit<ProposalRoom, "occupants"> & {
  occupants: ProposalOccupant[]
}

export function proposeRepeatRoomAssignments(
  rooms: readonly RepeatProposalRoom[],
  participants: readonly ProposalParticipant[],
): RoomProposal {
  const confirmedOccupants = (input: readonly RepeatProposalRoom[]): ProposalParticipant[] =>
    input.flatMap((room) =>
      room.occupants.filter((person) => person.isConfirmed && !person.individualAccommodation),
    )
  const baseline = proposeRoomAssignments({
    rooms,
    participants,
    fixedWishOwners: confirmedOccupants(rooms),
  })
  const previous = new Map<string, string>()
  const candidates = [...participants]
  const availableRooms = rooms.map((room) => {
    if (room.isLocked || room.occupants.some((person) => person.individualAccommodation)) {
      return room
    }

    const occupants = room.occupants.filter((person) => {
      if (person.isLocked || !person.isConfirmed) return true
      previous.set(person.applicationTermId, room.id)
      candidates.push(person)
      return false
    })
    return {
      ...room,
      occupants,
      freeBeds: room.freeBeds + room.occupants.length - occupants.length,
    }
  })
  if (!previous.size) return baseline

  const proposed = buildProposal(
    {
      rooms: availableRooms,
      participants: candidates,
      fixedWishOwners: confirmedOccupants(availableRooms),
      repeat: {
        previousRooms: previous,
        initialRooms: new Map([
          ...previous,
          ...baseline.placements.map(
            ({ applicationTermId, roomId }) => [applicationTermId, roomId] as const,
          ),
        ]),
      },
    },
    true,
  )
  // Existing attendees keep a bed even if the heuristic cannot find a valid rearrangement.
  if (proposed.unplaced.some((person) => previous.has(person.applicationTermId))) return baseline

  const newPlacements = proposed.placements.length - previous.size
  if (
    newPlacements < baseline.placements.length ||
    (newPlacements === baseline.placements.length &&
      proposed.wishes.filter((wish) => wish.fulfilled).length <=
        baseline.wishes.filter((wish) => wish.fulfilled).length)
  ) {
    return baseline
  }
  return {
    ...proposed,
    placements: proposed.placements.flatMap(({ applicationTermId, roomId }) => {
      const previousRoomId = previous.get(applicationTermId)
      return previousRoomId === roomId ? [] : [{ applicationTermId, roomId, previousRoomId }]
    }),
  }
}

export type ProposalSaveState = {
  applications: {
    id: string
    status: ApplicationTermStatus
    roomAssignment: { roomId: string; isLocked: boolean } | null
    application: { gender: Gender; individualAccommodation: boolean }
  }[]
  rooms: {
    id: string
    termId: string
    gender: Gender | null
    individual: boolean
    isLocked: boolean
    hasIndividualOccupant: boolean
    capacity: number
    extraBeds: number
    assignedCount: number
  }[]
}

export function rejectProposalChanges(
  termId: string,
  items: ProposalPlacement[],
  state: ProposalSaveState,
  publication?: { published: boolean; confirmed: boolean },
) {
  const ids = items.map((item) => item.applicationTermId)
  if (new Set(ids).size !== ids.length) return "ROOM_PROPOSAL_OUTDATED"
  const applications = new Map(
    state.applications.map((application) => [application.id, application]),
  )
  const rooms = new Map(state.rooms.map((room) => [room.id, room]))
  const occupancy = new Map(state.rooms.map((room) => [room.id, room.assignedCount]))

  // Count departures first so a swap through two full rooms is validated as a single change.
  for (const { previousRoomId, roomId } of items) {
    if (previousRoomId && previousRoomId !== roomId) {
      occupancy.set(previousRoomId, (occupancy.get(previousRoomId) ?? 0) - 1)
    }
  }
  for (const item of items) {
    const applicant = applications.get(item.applicationTermId)
    const room = rooms.get(item.roomId)
    const source = item.previousRoomId ? rooms.get(item.previousRoomId) : undefined
    if (!applicant || !room || (item.previousRoomId && !source)) return "FORBIDDEN"
    if (room.termId !== termId || (source && source.termId !== termId)) return "ROOM_NOT_IN_TERM"
    if (
      room.isLocked ||
      source?.isLocked ||
      room.individual ||
      room.hasIndividualOccupant ||
      source?.individual ||
      source?.hasIndividualOccupant ||
      applicant.roomAssignment?.isLocked ||
      (applicant.roomAssignment?.roomId ?? null) !== (item.previousRoomId ?? null) ||
      applicant.application.individualAccommodation ||
      (room.gender !== null && room.gender !== applicant.application.gender)
    ) {
      return "ROOM_PROPOSAL_OUTDATED"
    }
    if (applicant.status !== "CONFIRMED") return "ROOM_ASSIGNMENT_STATUS_INVALID"
    const alreadyInRoom = item.previousRoomId === item.roomId
    const assignedCount = occupancy.get(room.id) ?? room.assignedCount
    const rejection = rejectAssignment({
      status: applicant.status,
      room,
      assignedCount,
      alreadyInRoom,
    })
    if (rejection) return rejection
    if (!alreadyInRoom) occupancy.set(room.id, assignedCount + 1)
  }
  if (publication?.published && !publication.confirmed) {
    return "ROOM_PROPOSAL_PUBLISHED_CONFIRMATION_REQUIRED"
  }
  return null
}

const MAX_PASSES = 20

const byName = (a: ProposalParticipant, b: ProposalParticipant): number =>
  a.lastName.localeCompare(b.lastName, "cs") ||
  a.firstName.localeCompare(b.firstName, "cs") ||
  a.applicationTermId.localeCompare(b.applicationTermId)

type ProposalInput = {
  rooms: readonly ProposalRoom[]
  participants: readonly ProposalParticipant[]
  repeat?: {
    previousRooms: ReadonlyMap<string, string>
    initialRooms: ReadonlyMap<string, string>
  }
  fixedWishOwners?: readonly ProposalParticipant[]
}

/**
 * Proposes rooms for the confirmed participants without one (US-147), keeping the rules of US-37:
 * a room with a gender takes only that gender, nobody goes over the beds (no extra bed is added)
 * and people with individual accommodation and their rooms are left out. It fulfils as many wishes to
 * room together as it can: people who wish each other are grouped, then single moves and swaps
 * are tried while they fulfil more wishes. The placement prefers occupied rooms and, when a room
 * needs to be opened, uses the larger one to reduce the need for more rooms. Pure and deterministic:
 * the same input gives the same proposal.
 */
export function proposeRoomAssignments(input: ProposalInput): RoomProposal {
  const packed = buildProposal(input, true)
  const hasWishes = input.participants.some(
    (person) => !person.individualAccommodation && person.wishes.length > 0,
  )
  const hasFixedWishes = input.fixedWishOwners?.some((person) => person.wishes.length > 0)
  if (
    !hasWishes &&
    !hasFixedWishes &&
    !packed.unplaced.some(({ reason }) => reason === "NO_FREE_BED")
  ) {
    return packed
  }

  // A larger first room can leave less usable space for later groups. Compare with the
  // tight-fit order when wishes or participants without a bed make that trade-off relevant.
  const tightFit = buildProposal(input, false)
  if (tightFit.placements.length !== packed.placements.length) {
    return tightFit.placements.length > packed.placements.length ? tightFit : packed
  }
  const fulfilled = (proposal: RoomProposal): number =>
    proposal.wishes.filter((wish) => wish.fulfilled).length
  const wishDifference = fulfilled(tightFit) - fulfilled(packed)
  if (wishDifference !== 0) return wishDifference > 0 ? tightFit : packed
  const occupiedRoomIds = new Set(
    input.rooms.filter((room) => room.occupants.length).map((room) => room.id),
  )
  const openedRooms = (proposal: RoomProposal): number =>
    new Set(proposal.placements.map((item) => item.roomId).filter((id) => !occupiedRoomIds.has(id)))
      .size
  const openedDifference = openedRooms(tightFit) - openedRooms(packed)
  if (openedDifference !== 0) return openedDifference < 0 ? tightFit : packed
  const placementsInOccupiedRooms = (proposal: RoomProposal): number =>
    proposal.placements.filter(({ roomId }) => occupiedRoomIds.has(roomId)).length
  return placementsInOccupiedRooms(tightFit) > placementsInOccupiedRooms(packed) ? tightFit : packed
}

function buildProposal(input: ProposalInput, isPacking: boolean): RoomProposal {
  const eligibleRooms = input.rooms.filter(
    (room) => !room.isLocked && !room.occupants.some((person) => person.individualAccommodation),
  )
  const unplaced: RoomProposal["unplaced"] = []
  const candidates = input.participants
    .filter((person) => {
      if (!person.individualAccommodation) return true
      unplaced.push({
        applicationTermId: person.applicationTermId,
        reason: "INDIVIDUAL_ACCOMMODATION",
      })
      return false
    })
    .sort(byName)
  const candidateById = new Map(candidates.map((person) => [person.applicationTermId, person]))

  const fits = (room: ProposalRoom, person: ProposalParticipant): boolean =>
    room.gender === null || room.gender === person.gender

  // Who a wish names: the person's "first last" or "last first" (ignoring case and diacritics).
  const idsByName = new Map<string, string[]>()
  const register = (id: string, firstName: string, lastName: string) => {
    for (const key of new Set([
      normalizeName(`${firstName} ${lastName}`),
      normalizeName(`${lastName} ${firstName}`),
    ])) {
      idsByName.set(key, [...(idsByName.get(key) ?? []), id])
    }
  }
  for (const room of input.rooms) {
    for (const person of room.occupants) {
      register(person.applicationTermId, person.firstName, person.lastName)
    }
  }
  for (const person of candidates) {
    register(person.applicationTermId, person.firstName, person.lastName)
  }
  const wishesOf = (person: ProposalParticipant) =>
    person.wishes.map((name) => ({
      name,
      matches: (idsByName.get(normalizeName(name)) ?? []).filter(
        (id) => id !== person.applicationTermId,
      ),
    }))
  const wishOwners = [...candidates, ...(input.fixedWishOwners ?? [])]
  const wishes = new Map(wishOwners.map((person) => [person.applicationTermId, wishesOf(person)]))

  const roomOf = new Map<string, string>()
  const free = new Map(eligibleRooms.map((room) => [room.id, room.freeBeds]))
  const members = new Map<string, Set<string>>(eligibleRooms.map((room) => [room.id, new Set()]))
  const place = (id: string, roomId: string) => {
    unplace(id)
    roomOf.set(id, roomId)
    members.get(roomId)?.add(id)
    free.set(roomId, (free.get(roomId) ?? 0) - 1)
  }
  const unplace = (id: string) => {
    const roomId = roomOf.get(id)
    if (roomId === undefined) return
    roomOf.delete(id)
    members.get(roomId)?.delete(id)
    free.set(roomId, (free.get(roomId) ?? 0) + 1)
  }
  for (const room of input.rooms) {
    for (const person of room.occupants) {
      roomOf.set(person.applicationTermId, room.id)
      members.get(room.id)?.add(person.applicationTermId)
    }
  }
  for (const [id, roomId] of input.repeat?.initialRooms ?? []) place(id, roomId)
  const isFixed = (id: string) => !candidateById.has(id)
  const roomById = new Map(eligibleRooms.map((room) => [room.id, room]))

  // 1. Whoever names somebody already sleeping in a room with a free bed goes there.
  for (const person of candidates) {
    if (roomOf.has(person.applicationTermId)) continue
    const target = (wishes.get(person.applicationTermId) ?? [])
      .flatMap((wish) => wish.matches)
      .filter(isFixed)
      .map((id) => roomById.get(roomOf.get(id) ?? ""))
      .find((room) => room && (free.get(room.id) ?? 0) > 0 && fits(room, person))
    if (target) place(person.applicationTermId, target.id)
  }

  // 2. The rest is grouped by who wishes whom, biggest groups first, singles last.
  const waiting = candidates.filter((person) => !roomOf.has(person.applicationTermId))
  const hasSharedRoom = eligibleRooms.some((room) => room.gender === null)
  const canShare = (a: ProposalParticipant, b: ProposalParticipant) =>
    a.gender === b.gender || hasSharedRoom
  const parent = new Map(
    waiting.map((person) => [person.applicationTermId, person.applicationTermId]),
  )
  const find = (id: string): string => {
    let root = id
    while (parent.get(root) !== root) root = parent.get(root) ?? root
    return root
  }
  for (const person of waiting) {
    for (const wish of wishes.get(person.applicationTermId) ?? []) {
      for (const id of wish.matches) {
        const other = candidateById.get(id)
        if (other && parent.has(id) && canShare(person, other)) {
          parent.set(find(id), find(person.applicationTermId))
        }
      }
    }
  }
  const groups = new Map<string, ProposalParticipant[]>()
  for (const person of waiting) {
    const root = find(person.applicationTermId)
    groups.set(root, [...(groups.get(root) ?? []), person])
  }
  const orderedGroups = [...groups.values()].sort((a, b) => b.length - a.length)
  const occupancyPriority = (room: ProposalRoom): number =>
    room.occupants.length > 0 ? 2 : members.get(room.id)?.size ? 1 : 0
  for (const group of orderedGroups) {
    let rest = group
    while (rest.length > 0) {
      const options = eligibleRooms
        .map((room) => ({
          room,
          takes: Math.min(free.get(room.id) ?? 0, rest.filter((p) => fits(room, p)).length),
        }))
        .filter((option) => option.takes > 0)
      if (options.length === 0) break
      // Keep as much of the group together as possible. Prefer rooms occupied before the
      // proposal, then rooms already used by the proposal, and preserve spare beds in one room.
      const best = options.sort((a, b) => {
        if (a.takes !== b.takes) return b.takes - a.takes
        const freeDifference = (free.get(b.room.id) ?? 0) - (free.get(a.room.id) ?? 0)
        if (isPacking)
          return occupancyPriority(b.room) - occupancyPriority(a.room) || freeDifference
        return a.takes === rest.length ? -freeDifference : 0
      })[0]
      if (!best) break
      const chosen = rest.filter((p) => fits(best.room, p)).slice(0, best.takes)
      for (const person of chosen) place(person.applicationTermId, best.room.id)
      rest = rest.filter((person) => !chosen.includes(person))
    }
  }

  // 3. Move or swap candidates while they fulfil more wishes, including a fixed roommate’s wish.
  const score = (): number => {
    let total = 0
    for (const [id, list] of wishes) {
      const room = roomOf.get(id)
      if (room === undefined) continue
      for (const wish of list) {
        if (wish.matches.some((match) => roomOf.get(match) === room)) total += 1
      }
    }
    return total
  }
  const previousRooms = input.repeat?.previousRooms
  const tryInto = (
    id: string,
    roomId: string,
    operation: "move" | "moveOrSwap" | "restore",
  ): boolean => {
    const person = candidateById.get(id)
    const target = roomById.get(roomId)
    const from = roomOf.get(id)
    if (!person || !target || from === undefined || from === roomId || !fits(target, person)) {
      return false
    }
    const restoring = operation === "restore"
    const before = score()
    const improves = () => (restoring ? score() >= before : score() > before)
    if ((free.get(roomId) ?? 0) > 0) {
      place(id, roomId)
      if (improves()) return true
      place(id, from)
    }
    // A swap preserves both occupancy counts, so it cannot fix an overfilled room.
    if (operation === "move" || (free.get(roomId) ?? 0) < 0 || (free.get(from) ?? 0) < 0) {
      return false
    }
    for (const otherId of [...(members.get(roomId) ?? [])]) {
      const other = candidateById.get(otherId)
      const source = roomById.get(from)
      if (!other || !source || !fits(source, other)) continue
      // Restoring one occupant must not displace another from their original room.
      if (restoring && previousRooms?.get(otherId) === roomId) continue
      place(id, roomId)
      place(otherId, from)
      if (improves()) return true
      place(otherId, roomId)
      place(id, from)
    }
    return false
  }
  const improveWishes = (operation: "move" | "moveOrSwap"): boolean => {
    let isImproved = false
    for (const person of wishOwners) {
      const id = person.applicationTermId
      if (!roomOf.has(id)) continue
      for (const wish of wishes.get(id) ?? []) {
        for (const match of wish.matches) {
          const matchRoom = roomOf.get(match)
          const ownRoom = roomOf.get(id)
          if (matchRoom === undefined || ownRoom === undefined || matchRoom === ownRoom) continue
          if (tryInto(id, matchRoom, operation) || tryInto(match, ownRoom, operation)) {
            isImproved = true
          }
        }
      }
    }
    return isImproved
  }
  for (let pass = 0; pass < MAX_PASSES; pass += 1) {
    // Let every wish try a free bed before swapping any existing occupants.
    if (previousRooms && improveWishes("move")) continue
    if (!improveWishes("moveOrSwap")) break
  }

  if (previousRooms) {
    // A later improvement can make an earlier move redundant. Each successful return
    // leaves fewer existing occupants displaced and preserves the fulfilled wish count.
    let restored: boolean
    do {
      restored = false
      for (const [id, roomId] of previousRooms) {
        if (tryInto(id, roomId, "restore")) restored = true
      }
    } while (restored)
  }

  // Further packing would move existing attendees without improving a wish.
  if (!input.repeat) {
    // After wish improvements, close a room opened by the proposal if its entire group fits
    // into another used room. Moving the group together preserves every fulfilled wish.
    for (const room of eligibleRooms) {
      if (room.occupants.length > 0) continue
      const group = [...(members.get(room.id) ?? [])]
      if (group.length === 0) continue
      const target = eligibleRooms
        .filter(
          (other) =>
            other.id !== room.id &&
            occupancyPriority(other) > 0 &&
            (free.get(other.id) ?? 0) >= group.length &&
            group.every((id) => fits(other, candidateById.get(id)!)),
        )
        .sort((a, b) => occupancyPriority(b) - occupancyPriority(a))[0]
      if (target) for (const id of group) place(id, target.id)
    }

    // Some groups cannot move together. Fill spare beds in rooms with fixed occupants using
    // individual moves that maintain the score, including wishes others made for that person.
    const occupiedRooms = eligibleRooms.filter((room) => room.occupants.length > 0)
    let currentScore = score()
    // Successful moves only go from newly opened rooms to rooms with fixed occupants.
    // Each pass with a move therefore leaves fewer candidates in newly opened rooms.
    let moved: boolean
    do {
      moved = false
      for (const person of candidates) {
        const id = person.applicationTermId
        const source = roomById.get(roomOf.get(id) ?? "")
        if (!source || source.occupants.length > 0) continue
        for (const target of occupiedRooms) {
          if ((free.get(target.id) ?? 0) < 1 || !fits(target, person)) continue
          place(id, target.id)
          const nextScore = score()
          if (nextScore >= currentScore) {
            currentScore = nextScore
            moved = true
            break
          }
          place(id, source.id)
        }
      }
    } while (moved)
  }

  const placed = candidates.filter((person) => roomOf.has(person.applicationTermId))
  for (const person of candidates) {
    if (!roomOf.has(person.applicationTermId)) {
      unplaced.push({ applicationTermId: person.applicationTermId, reason: "NO_FREE_BED" })
    }
  }
  return {
    placements: placed.map((person) => ({
      applicationTermId: person.applicationTermId,
      roomId: roomOf.get(person.applicationTermId) ?? "",
    })),
    unplaced,
    wishes: wishOwners
      .filter((person) => roomOf.has(person.applicationTermId))
      .flatMap((person) =>
        (wishes.get(person.applicationTermId) ?? []).map((wish) => ({
          applicationTermId: person.applicationTermId,
          name: wish.name,
          matches: wish.matches,
          fulfilled: wish.matches.some(
            (id) => roomOf.get(id) === roomOf.get(person.applicationTermId),
          ),
        })),
      ),
  }
}
