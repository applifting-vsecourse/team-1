import { z } from "zod"

/** Largest file the server takes; checked here only to answer before the upload starts. */
export const MAX_DOCUMENT_BYTES = 10 * 1024 * 1024

/** PDF, JPG, PNG and the HEIC an iPhone writes (the server turns it into JPEG, D-394). */
export const DOCUMENT_ACCEPT = "application/pdf,image/jpeg,image/png,image/heic,image/heif,.heic"

export const documentStateSchema = z.object({
  id: z.string(),
  name: z.string(),
  /** `yyyy-MM-dd`; `null` = no deadline. */
  dueDate: z.string().nullable(),
  hasForm: z.boolean(),
  formFileName: z.string().nullable(),
  acceptsUpload: z.boolean(),
  paperSubmittedAt: z.string().nullable(),
  /** Who recorded the paper. */
  paperSubmittedBy: z.string().nullable(),
  upload: z
    .object({
      fileName: z.string(),
      contentType: z.string(),
      uploadedAt: z.string(),
      status: z.enum(["PENDING_REVIEW", "RETURNED", "ACCEPTED"]),
      /** Shown in the application only; never in an e-mail. */
      returnReason: z.string().nullable(),
    })
    .nullable(),
  progress: z.enum(["HANDED_IN", "PENDING_REVIEW", "RETURNED", "MISSING"]),
  isOverdue: z.boolean(),
  /** The participant may send a file in (a replacement too). */
  canUpload: z.boolean(),
  /** The participant may take back the file that waits for a decision. */
  canRemove: z.boolean(),
})
export type DocumentState = z.infer<typeof documentStateSchema>
export const documentStatesSchema = z.array(documentStateSchema)

/** The body of an upload: one file in the field `file`. */
export const documentUploadBody = (file: File): FormData => {
  const body = new FormData()
  body.set("file", file, file.name)
  return body
}

export type FetchedFile = { blob: Blob; fileName: string }

/** The file name the server put in `Content-Disposition`. */
export function fileNameOf(response: Response, fallback: string): string {
  const encoded = /filename\*=UTF-8''([^;]+)/i.exec(
    response.headers.get("Content-Disposition") ?? "",
  )?.[1]
  return encoded ? decodeURIComponent(encoded) : fallback
}

/** Saves a file the browser holds as a download. */
export function saveFile({ blob, fileName }: FetchedFile): void {
  const url = URL.createObjectURL(blob)
  const link = document.createElement("a")
  link.href = url
  link.download = fileName
  document.body.append(link)
  link.click()
  link.remove()
  setTimeout(() => URL.revokeObjectURL(url), 1000)
}

/** Shows a file in a new tab; the tab is opened first so a popup blocker does not eat it. */
export async function openFileInTab(load: () => Promise<FetchedFile>): Promise<void> {
  const tab = window.open("", "_blank")
  try {
    const { blob } = await load()
    const url = URL.createObjectURL(blob)
    if (tab) tab.location.href = url
    else window.location.assign(url)
    setTimeout(() => URL.revokeObjectURL(url), 60_000)
  } catch (error) {
    tab?.close()
    throw error
  }
}
