import type { DocumentState } from "@/lib/documents"

import { documentTask, isDocumentListed } from "@/features/participant/lib/document-tasks"

const base: DocumentState = {
  id: "d1",
  name: "Bezinfekčnost",
  dueDate: null,
  hasForm: false,
  formFileName: null,
  acceptsUpload: false,
  paperSubmittedAt: null,
  paperSubmittedBy: null,
  upload: null,
  progress: "MISSING",
  isOverdue: false,
  canUpload: false,
  canRemove: false,
}
const upload = (status: "PENDING_REVIEW" | "RETURNED" | "ACCEPTED") => ({
  fileName: "a.pdf",
  contentType: "application/pdf",
  uploadedAt: "2027-06-01T10:00:00.000Z",
  status,
  returnReason: null,
})

describe("documentTask", () => {
  it("asks for a file where the document takes uploads", () => {
    expect(documentTask({ ...base, acceptsUpload: true })).toBe("UPLOAD")
  })

  it("asks for a new file after a return and for nothing while one waits", () => {
    expect(
      documentTask({
        ...base,
        acceptsUpload: true,
        upload: upload("RETURNED"),
        progress: "RETURNED",
      }),
    ).toBe("REUPLOAD")
    expect(
      documentTask({
        ...base,
        acceptsUpload: true,
        upload: upload("PENDING_REVIEW"),
        progress: "PENDING_REVIEW",
      }),
    ).toBeNull()
  })

  it("offers the form of a paper document and nothing for one without a form", () => {
    expect(documentTask({ ...base, hasForm: true })).toBe("FORM")
    expect(documentTask(base)).toBeNull()
  })

  it("asks for nothing once the document is handed in", () => {
    expect(
      documentTask({
        ...base,
        hasForm: true,
        paperSubmittedAt: "2027-06-28T10:00:00.000Z",
        progress: "HANDED_IN",
      }),
    ).toBeNull()
    expect(
      documentTask({
        ...base,
        acceptsUpload: true,
        upload: upload("ACCEPTED"),
        progress: "HANDED_IN",
      }),
    ).toBeNull()
  })
})

describe("isDocumentListed", () => {
  it("lists a document once paper or a file exists for it", () => {
    expect(isDocumentListed(base)).toBe(false)
    expect(isDocumentListed({ ...base, paperSubmittedAt: "2027-06-28T10:00:00.000Z" })).toBe(true)
    expect(isDocumentListed({ ...base, upload: upload("PENDING_REVIEW") })).toBe(true)
  })
})
