import { AppException } from "@/shared/errors/app.exception"
import {
  canRemoveUpload,
  canStopAcceptingUploads,
  canUpload,
  checkDocumentFile,
  detectDocumentType,
  documentDownloadName,
  documentProgress,
  isOverdue,
  MAX_DOCUMENT_BYTES,
  missingDocumentCount,
  nearestOwedDue,
  normalizeDocumentInput,
  owesDocuments,
} from "./document"

const pdf = Buffer.concat([Buffer.from("%PDF-1.7\n"), Buffer.alloc(32)])
const png = Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 0, 0, 0, 0])
const jpeg = Buffer.from([0xff, 0xd8, 0xff, 0xe0, 0, 0, 0, 0, 0, 0, 0, 0])
const heic = Buffer.concat([Buffer.from([0, 0, 0, 24]), Buffer.from("ftypheic"), Buffer.alloc(16)])

const file = (buffer: Buffer, mimetype: string, originalname = "scan.pdf") => ({
  buffer,
  mimetype,
  originalname,
})
const code = (action: () => unknown): string | undefined => {
  try {
    action()
  } catch (error) {
    return error instanceof AppException ? (error.getResponse() as { code: string }).code : "OTHER"
  }
  return undefined
}

describe("document files", () => {
  it("recognises PDF, JPEG, PNG and HEIC by their bytes", () => {
    expect(detectDocumentType(pdf)).toBe("application/pdf")
    expect(detectDocumentType(png)).toBe("image/png")
    expect(detectDocumentType(jpeg)).toBe("image/jpeg")
    expect(detectDocumentType(heic)).toBe("image/heic")
    expect(detectDocumentType(Buffer.from("hello world, not a file"))).toBeNull()
  })

  it("takes a PDF, a photo and an iPhone HEIC as an upload", () => {
    expect(checkDocumentFile(file(pdf, "application/pdf"), "UPLOAD").contentType).toBe(
      "application/pdf",
    )
    expect(checkDocumentFile(file(png, "image/png", "a.png"), "UPLOAD").contentType).toBe(
      "image/png",
    )
    expect(checkDocumentFile(file(jpeg, "image/jpeg", "a.jpg"), "UPLOAD").contentType).toBe(
      "image/jpeg",
    )
    expect(checkDocumentFile(file(heic, "image/heic", "a.heic"), "UPLOAD").contentType).toBe(
      "image/heic",
    )
    // Some phones send HEIC without a proper type.
    expect(
      checkDocumentFile(file(heic, "application/octet-stream", "a.heic"), "UPLOAD").contentType,
    ).toBe("image/heic")
  })

  it("takes only a PDF as the form to print", () => {
    expect(checkDocumentFile(file(pdf, "application/pdf"), "FORM").contentType).toBe(
      "application/pdf",
    )
    expect(code(() => checkDocumentFile(file(png, "image/png", "a.png"), "FORM"))).toBe(
      "DOCUMENT_FORM_INVALID_TYPE",
    )
  })

  it("refuses a file that is not what it says, whatever its extension", () => {
    expect(
      code(() => checkDocumentFile(file(Buffer.from("just text"), "application/pdf"), "UPLOAD")),
    ).toBe("DOCUMENT_FILE_INVALID_TYPE")
    expect(code(() => checkDocumentFile(file(png, "application/pdf"), "UPLOAD"))).toBe(
      "DOCUMENT_FILE_INVALID_TYPE",
    )
  })

  it("refuses a file over 10 MB and takes one of exactly 10 MB", () => {
    const big = Buffer.concat([pdf, Buffer.alloc(MAX_DOCUMENT_BYTES)])
    expect(code(() => checkDocumentFile(file(big, "application/pdf"), "UPLOAD"))).toBe(
      "DOCUMENT_FILE_TOO_LARGE",
    )
    const exact = Buffer.concat([pdf, Buffer.alloc(MAX_DOCUMENT_BYTES - pdf.length)])
    expect(checkDocumentFile(file(exact, "application/pdf"), "UPLOAD").contentType).toBe(
      "application/pdf",
    )
  })

  it("names the download after what the file really is", () => {
    expect(documentDownloadName("scan.heic", "image/jpeg")).toBe("scan.jpg")
    expect(documentDownloadName("", "application/pdf")).toBe("document.pdf")
  })
})

describe("document input", () => {
  it("needs a name and takes the deadline as optional", () => {
    expect(normalizeDocumentInput({ name: "  Bezinfekčnost ", dueDate: "2027-06-30" })).toEqual({
      name: "Bezinfekčnost",
      dueDate: "2027-06-30",
      acceptsUpload: false,
    })
    expect(normalizeDocumentInput({ name: "Souhlas", dueDate: null })?.dueDate).toBeNull()
    expect(normalizeDocumentInput({ name: "Souhlas" })?.dueDate).toBeNull()
    expect(normalizeDocumentInput({ name: "   " })).toBeNull()
    expect(normalizeDocumentInput({ name: "x".repeat(101) })).toBeNull()
  })

  it("refuses a date that does not exist", () => {
    expect(normalizeDocumentInput({ name: "A", dueDate: "2027-02-30" })).toBeNull()
    expect(normalizeDocumentInput({ name: "A", dueDate: "30. 6. 2027" })).toBeNull()
  })
})

describe("what is still missing", () => {
  const none = { paperSubmittedAt: null, status: null } as const
  it("treats paper and an accepted file as handed in, a waiting or returned file as not", () => {
    expect(documentProgress({ ...none, paperSubmittedAt: new Date() })).toBe("HANDED_IN")
    expect(documentProgress({ ...none, status: "ACCEPTED" })).toBe("HANDED_IN")
    expect(documentProgress({ ...none, status: "PENDING_REVIEW" })).toBe("PENDING_REVIEW")
    expect(documentProgress({ ...none, status: "RETURNED" })).toBe("RETURNED")
    expect(documentProgress(none)).toBe("MISSING")
    // Paper handed in while a file waits: nothing is missing, the file may still be decided.
    expect(documentProgress({ paperSubmittedAt: new Date(), status: "RETURNED" })).toBe("HANDED_IN")
  })

  it("is overdue only past the deadline and only while not handed in; without a deadline never", () => {
    const today = new Date("2027-07-01T00:00:00.000Z")
    const deadline = new Date("2027-06-30T00:00:00.000Z")
    expect(isOverdue(deadline, "MISSING", today)).toBe(true)
    expect(isOverdue(deadline, "PENDING_REVIEW", today)).toBe(true)
    expect(isOverdue(deadline, "HANDED_IN", today)).toBe(false)
    expect(isOverdue(deadline, "MISSING", deadline)).toBe(false)
    expect(isOverdue(null, "MISSING", today)).toBe(false)
  })
})

describe("what may change", () => {
  it("lets a participant send a file in until the organizer accepts one", () => {
    expect(canUpload({ acceptsUpload: true }, null)).toBe(true)
    expect(canUpload({ acceptsUpload: true }, "PENDING_REVIEW")).toBe(true)
    expect(canUpload({ acceptsUpload: true }, "RETURNED")).toBe(true)
    expect(canUpload({ acceptsUpload: true }, "ACCEPTED")).toBe(false)
    expect(canUpload({ acceptsUpload: false }, null)).toBe(false)
  })

  it("lets a participant take back only a file that waits for a decision", () => {
    expect(canRemoveUpload("PENDING_REVIEW")).toBe(true)
    expect(canRemoveUpload("RETURNED")).toBe(false)
    expect(canRemoveUpload("ACCEPTED")).toBe(false)
    expect(canRemoveUpload(null)).toBe(false)
  })

  it("keeps the online upload on while any file exists", () => {
    expect(canStopAcceptingUploads(0)).toBe(true)
    expect(canStopAcceptingUploads(1)).toBe(false)
  })
})

describe("who owes documents", () => {
  const paper = new Date("2027-06-01T00:00:00Z")
  it("asks only confirmed applications whose term is still on", () => {
    expect(owesDocuments([{ status: "CONFIRMED", cancelledAt: null }])).toBe(true)
    expect(owesDocuments([{ status: "TO_EVALUATE", cancelledAt: null }])).toBe(false)
    expect(owesDocuments([{ status: "WAITLISTED", cancelledAt: null }])).toBe(false)
    expect(owesDocuments([{ status: "CONFIRMED", cancelledAt: paper }])).toBe(false)
  })

  it("counts the documents not handed in and nothing for one that owes none", () => {
    const handIns = [
      { eventDocumentId: "a", paperSubmittedAt: paper, status: null },
      { eventDocumentId: "b", paperSubmittedAt: null, status: "RETURNED" as const },
    ]
    expect(missingDocumentCount(["a", "b", "c"], handIns, true)).toBe(2)
    expect(missingDocumentCount(["a", "b", "c"], handIns, false)).toBe(0)
  })

  it("gives the earliest deadline of a document somebody still owes, even a passed one", () => {
    const documents = [
      { id: "a", dueDate: new Date("2027-05-01T00:00:00Z") },
      { id: "b", dueDate: new Date("2027-06-30T00:00:00Z") },
      { id: "c", dueDate: null },
    ]
    const handedA = [{ eventDocumentId: "a", paperSubmittedAt: paper, status: null }]
    expect(nearestOwedDue(documents, [handedA, []])?.toISOString().slice(0, 10)).toBe("2027-05-01")
    // Everybody handed in A, so the nearest owed deadline is B's.
    expect(nearestOwedDue(documents, [handedA])?.toISOString().slice(0, 10)).toBe("2027-06-30")
    expect(nearestOwedDue([documents[2]!], [[]])).toBeNull()
    expect(nearestOwedDue(documents, [])).toBeNull()
  })
})
