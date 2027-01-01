import { Transaction } from "@/core/prisma/unit-of-work"
import {
  addCampDocument,
  addCampMember,
  addMealOption,
  CampMember,
  loadSummerCamp,
  saveCampDiet,
  saveCampStay,
  saveCampSubmissions,
} from "@/scripts/seed/repositories/summer-camp.repository"
import { date } from "./seed-database"

type Bytes = Uint8Array<ArrayBuffer>
export type CampDocuments = { form: Bytes; consent: Bytes; filled: Bytes }

export async function fillSummerCamp(
  tx: Transaction,
  params: {
    organizationId: string
    eventId: string
    jana: { id: string; name: string }
    tomas: { id: string }
    documents: CampDocuments
  },
): Promise<void> {
  const { organizationId, eventId, jana, tomas, documents } = params
  const scope = { organizationId, eventId }
  const { termId, rooms, applications } = await loadSummerCamp(tx, scope)
  const roomId = (name: string): string => rooms.find((room) => room.name === name)!.id
  // In the order they applied: the crowd first, then Petra's three children.
  const crowd = applications.slice(0, 22)
  const [anezka, , eliska] = applications.slice(22)

  await saveCampStay(tx, organizationId, {
    assignments: crowd.slice(2, 18).map(({ applicationTermId, gender }, i) => ({
      applicationTermId,
      roomId: roomId(`Chatka ${(gender === "FEMALE" ? 1 : 5) + Math.floor(i / 8)}`),
      isLocked: i < 3,
    })),
    room: { id: roomId("Chatka 5"), isLocked: true },
    // A colleague's change, visible with his name in the history of the application.
    change: {
      applicationTermId: crowd[21]!.applicationTermId,
      fromStatus: "CONFIRMED",
      toStatus: "CANCELLED",
      changedById: tomas.id,
    },
  })

  const options: string[] = []
  for (const [position, name] of ["Vegetariánská", "Bez lepku", "Bez laktózy"].entries()) {
    options.push(await addMealOption(tx, { ...scope, name, position }))
  }
  const diets: [applicant: number, option: number, allergies?: string][] = [
    [2, 0],
    [3, 1, "Ořechy"],
    [6, 0],
    [9, 2],
    [12, 1],
  ]
  for (const [applicant, option, allergies] of diets) {
    await saveCampDiet(tx, {
      organizationId,
      applicationId: crowd[applicant]!.id,
      optionId: options[option]!,
      allergies,
      actorId: jana.id,
      actorName: jana.name,
      kind: "ENTERED",
      subject: "MEALS",
    })
  }

  const team: CampMember[] = [
    {
      name: "Martin Beneš",
      function: "Vedoucí",
      gender: "MALE",
      email: "martin.benes@example.com",
      roomId: roomId("Srub muži"),
    },
    // No bed yet: he does not take a place in the capacity.
    {
      name: "Ondřej Šimek",
      function: "Vedoucí",
      gender: "MALE",
      email: "ondrej.simek@example.com",
      optionId: options[0],
    },
    {
      name: "Věra Kučerová",
      function: "Kuchařka",
      gender: "FEMALE",
      email: "vera.kucerova@example.com",
      roomId: roomId("Srub ženy"),
      optionId: options[1],
    },
    {
      name: "Hana Pokorná",
      function: "Zdravotnice",
      gender: "FEMALE",
      email: "hana.pokorna@example.com",
      roomId: roomId("Srub ženy"),
      allergies: "Alergie na včelí bodnutí a med",
    },
  ]
  for (const member of team) await addCampMember(tx, scope, termId, member)

  const form = { formContentType: "application/pdf", eventId }
  const health = await addCampDocument(tx, {
    ...form,
    name: "Potvrzení o bezinfekčnosti",
    dueDate: date("2027-07-02"),
    formFileName: "bezinfekcnost.pdf",
    formData: documents.form,
    acceptsUpload: true,
    position: 0,
  })
  const consent = await addCampDocument(tx, {
    ...form,
    name: "Souhlas zákonného zástupce",
    dueDate: date("2027-07-04"),
    formFileName: "souhlas.pdf",
    formData: documents.consent,
    acceptsUpload: false,
    position: 1,
  })
  const now = new Date()
  const upload = {
    eventDocumentId: health,
    contentType: "application/pdf",
    data: documents.filled,
    uploadedAt: now,
  }
  await saveCampSubmissions(tx, [
    ...crowd.slice(0, 14).flatMap((application) =>
      [health, consent].map((eventDocumentId) => ({
        applicationId: application.id,
        eventDocumentId,
        paperSubmittedAt: now,
        paperSubmittedById: jana.id,
      })),
    ),
    // Anežka waits for a decision, Eliška got hers back, Matyáš has sent nothing.
    {
      ...upload,
      applicationId: anezka!.id,
      fileName: "bezinfekcnost-anezka.pdf",
      status: "PENDING_REVIEW",
    },
    {
      ...upload,
      applicationId: eliska!.id,
      fileName: "bezinfekcnost-eliska.pdf",
      status: "RETURNED",
      returnReason: "Chybí podpis zákonného zástupce.",
      decidedAt: now,
      decidedById: jana.id,
    },
  ])
}
