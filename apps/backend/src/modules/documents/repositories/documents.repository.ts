import { PrismaService } from "@/core/prisma/prisma.service"
import { Prisma } from "@/generated/prisma/client"
import {
  CheckedDocumentFile,
  DocumentInput,
  documentProgress,
  DocumentState,
  DocumentUploadStatus,
  FormChange,
  isoDay,
  isOverdue,
  isStoredDocumentType,
  owesDocuments,
  StoredDocumentType,
} from "@/modules/documents/domain/document"
import { Injectable } from "@nestjs/common"

type Db = Pick<Prisma.TransactionClient, "eventDocument" | "applicationDocument" | "application">

/** Whose application it is: the participant's own (from the session) or the organization's. */
export type DocumentScope = { userId: string } | { organizationId: string }

/** An application as the documents need it: who it is, which event, whether it is asked for documents. */
export type DocumentApplication = {
  id: string
  eventId: string
  organizationId: string
  eventName: string
  organizationName: string
  accessToken: string
  email: string
  locale: "cs" | "en"
  participant: string
  /** At least one term the applicant still takes part in. */
  takesPart: boolean
}

export type StoredFile = { fileName: string; contentType: string; data: Uint8Array<ArrayBuffer> }

export type EventDocumentRow = {
  id: string
  name: string
  dueDate: string | null
  hasForm: boolean
  formFileName: string | null
  acceptsUpload: boolean
  position: number
  /** Applications that sent a file in, whatever its state. */
  uploadedCount: number
}

const eventDocumentRow = (row: {
  id: string
  name: string
  dueDate: Date | null
  formFileName: string | null
  formContentType: string | null
  acceptsUpload: boolean
  position: number
  _count: { applicationDocuments: number }
}): EventDocumentRow => ({
  id: row.id,
  name: row.name,
  dueDate: row.dueDate ? isoDay(row.dueDate) : null,
  hasForm: row.formContentType !== null,
  formFileName: row.formFileName,
  acceptsUpload: row.acceptsUpload,
  position: row.position,
  uploadedCount: row._count.applicationDocuments,
})

const rowSelect = {
  id: true,
  name: true,
  dueDate: true,
  formFileName: true,
  formContentType: true,
  acceptsUpload: true,
  position: true,
  // The count is of rows that hold a file (`data` is set together with `status`).
  _count: { select: { applicationDocuments: { where: { status: { not: null } } } } },
} satisfies Prisma.EventDocumentSelect

@Injectable()
export class DocumentsRepository {
  constructor(private readonly prisma: PrismaService) {}

  async listForEvent(eventId: string, db: Db = this.prisma): Promise<EventDocumentRow[]> {
    const rows = await db.eventDocument.findMany({
      where: { eventId },
      select: rowSelect,
      orderBy: [{ position: "asc" }, { id: "asc" }],
    })
    return rows.map(eventDocumentRow)
  }

  async findForEvent(
    eventId: string,
    documentId: string,
    db: Db = this.prisma,
  ): Promise<EventDocumentRow | null> {
    const row = await db.eventDocument.findFirst({
      where: { id: documentId, eventId },
      select: rowSelect,
    })
    return row ? eventDocumentRow(row) : null
  }

  async create(
    eventId: string,
    input: DocumentInput,
    form: CheckedDocumentFile | null,
    db: Db = this.prisma,
  ): Promise<string> {
    const last = await db.eventDocument.aggregate({ where: { eventId }, _max: { position: true } })
    const created = await db.eventDocument.create({
      data: {
        eventId,
        name: input.name,
        dueDate: input.dueDate ? new Date(`${input.dueDate}T00:00:00.000Z`) : null,
        acceptsUpload: input.acceptsUpload,
        position: (last._max.position ?? -1) + 1,
        ...(form
          ? { formFileName: form.fileName, formContentType: form.contentType, formData: form.data }
          : {}),
      },
      select: { id: true },
    })
    return created.id
  }

  async update(
    documentId: string,
    input: DocumentInput,
    form: FormChange,
    db: Db = this.prisma,
  ): Promise<void> {
    await db.eventDocument.update({
      where: { id: documentId },
      data: {
        name: input.name,
        dueDate: input.dueDate ? new Date(`${input.dueDate}T00:00:00.000Z`) : null,
        acceptsUpload: input.acceptsUpload,
        ...(form.kind === "SET"
          ? {
              formFileName: form.file.fileName,
              formContentType: form.file.contentType,
              formData: form.file.data,
            }
          : form.kind === "REMOVE"
            ? { formFileName: null, formContentType: null, formData: null }
            : {}),
      },
    })
  }

  /**
   * Deletes the document only while nobody uploaded or handed in anything for it, in one statement
   * so a hand-in that lands meanwhile makes it match nothing. `false` when it was not deleted.
   */
  async deleteUnused(eventId: string, documentId: string): Promise<boolean> {
    const result = await this.prisma.eventDocument.deleteMany({
      where: {
        id: documentId,
        eventId,
        applicationDocuments: {
          none: { OR: [{ status: { not: null } }, { paperSubmittedAt: { not: null } }] },
        },
      },
    })
    return result.count === 1
  }

  /**
   * Turns the online upload off only while no file exists, in one statement: an upload that
   * lands in between makes it match nothing, so the caller refuses instead of orphaning a file.
   */
  async stopAcceptingUploads(documentId: string, db: Db = this.prisma): Promise<boolean> {
    const result = await db.eventDocument.updateMany({
      where: { id: documentId, applicationDocuments: { none: { status: { not: null } } } },
      data: { acceptsUpload: false },
    })
    return result.count === 1
  }

  async formOf(eventId: string, documentId: string): Promise<StoredFile | null> {
    const row = await this.prisma.eventDocument.findFirst({
      where: { id: documentId, eventId },
      select: { formFileName: true, formContentType: true, formData: true },
    })
    if (!row?.formData || !row.formContentType || !row.formFileName) return null
    return { fileName: row.formFileName, contentType: row.formContentType, data: row.formData }
  }

  async findApplication(
    scope: DocumentScope,
    applicationId: string,
  ): Promise<DocumentApplication | null> {
    const row = await this.prisma.application.findFirst({
      where: { id: applicationId, ...scope },
      select: {
        id: true,
        eventId: true,
        organizationId: true,
        accessToken: true,
        email: true,
        locale: true,
        firstName: true,
        lastName: true,
        event: { select: { name: true } },
        organization: { select: { name: true } },
        terms: { select: { status: true, term: { select: { cancelledAt: true } } } },
      },
    })
    if (!row) return null
    return {
      id: row.id,
      eventId: row.eventId,
      organizationId: row.organizationId,
      eventName: row.event.name,
      organizationName: row.organization.name,
      accessToken: row.accessToken,
      email: row.email,
      locale: row.locale,
      participant: `${row.firstName} ${row.lastName}`,
      takesPart: owesDocuments(
        row.terms.map(({ status, term }) => ({ status, cancelledAt: term.cancelledAt })),
      ),
    }
  }

  /** Every document of the event with what the application handed in for it (never the file bytes). */
  async statesOf(applicationId: string, eventId: string, today: Date): Promise<DocumentState[]> {
    const [documents, handedIn] = await Promise.all([
      this.prisma.eventDocument.findMany({
        where: { eventId },
        orderBy: [{ position: "asc" }, { id: "asc" }],
        select: {
          id: true,
          name: true,
          dueDate: true,
          formFileName: true,
          formContentType: true,
          acceptsUpload: true,
        },
      }),
      this.prisma.applicationDocument.findMany({
        where: { applicationId },
        select: {
          eventDocumentId: true,
          paperSubmittedAt: true,
          paperSubmittedBy: { select: { name: true, email: true } },
          fileName: true,
          contentType: true,
          uploadedAt: true,
          status: true,
          returnReason: true,
          decidedAt: true,
        },
      }),
    ])
    const byDocument = new Map(handedIn.map((row) => [row.eventDocumentId, row]))
    return documents.map((document) => {
      const row = byDocument.get(document.id)
      const status = row?.status ?? null
      const progress = documentProgress({
        paperSubmittedAt: row?.paperSubmittedAt ?? null,
        status,
      })
      return {
        id: document.id,
        name: document.name,
        dueDate: document.dueDate ? isoDay(document.dueDate) : null,
        hasForm: document.formContentType !== null,
        formFileName: document.formFileName,
        acceptsUpload: document.acceptsUpload,
        paperSubmittedAt: row?.paperSubmittedAt ?? null,
        paperSubmittedBy: row?.paperSubmittedBy
          ? row.paperSubmittedBy.name?.trim() || row.paperSubmittedBy.email
          : null,
        upload:
          row && status && row.fileName && row.contentType && row.uploadedAt
            ? {
                fileName: row.fileName,
                contentType: isStoredDocumentType(row.contentType)
                  ? row.contentType
                  : ("application/pdf" as StoredDocumentType),
                uploadedAt: row.uploadedAt,
                status,
                returnReason: row.returnReason,
                decidedAt: row.decidedAt,
              }
            : null,
        progress,
        isOverdue: isOverdue(document.dueDate, progress, today),
      }
    })
  }

  /** The document belongs to the event of the application; a stranger's ID matches nothing. */
  async acceptsUpload(eventId: string, documentId: string): Promise<boolean | null> {
    const row = await this.prisma.eventDocument.findFirst({
      where: { id: documentId, eventId },
      select: { acceptsUpload: true },
    })
    return row ? row.acceptsUpload : null
  }

  async hasDocument(eventId: string, documentId: string): Promise<boolean> {
    return (await this.prisma.eventDocument.count({ where: { id: documentId, eventId } })) === 1
  }

  /** Sets the paper mark, creating the row on the first one; `null` cancels it. */
  async setPaper(
    applicationId: string,
    documentId: string,
    by: string | null,
    now: Date,
  ): Promise<void> {
    await this.prisma.applicationDocument.upsert({
      where: { applicationId_eventDocumentId: { applicationId, eventDocumentId: documentId } },
      create: {
        applicationId,
        eventDocumentId: documentId,
        ...(by ? { paperSubmittedAt: now, paperSubmittedById: by } : {}),
      },
      update: by
        ? { paperSubmittedAt: now, paperSubmittedById: by }
        : { paperSubmittedAt: null, paperSubmittedById: null },
    })
  }

  /**
   * Stores a participant's file as waiting for review. It replaces a waiting or returned one and
   * never an accepted one: the status in the `where` is the guard against a decision made meanwhile.
   */
  async storeUpload(
    applicationId: string,
    documentId: string,
    file: { fileName: string; contentType: StoredDocumentType; data: Uint8Array<ArrayBuffer> },
    now: Date,
  ): Promise<boolean> {
    const data = {
      fileName: file.fileName,
      contentType: file.contentType,
      data: file.data,
      uploadedAt: now,
      status: "PENDING_REVIEW" as const,
      returnReason: null,
      decidedAt: null,
      decidedById: null,
    }
    return this.prisma.$transaction(async (tx) => {
      const updated = await tx.applicationDocument.updateMany({
        where: {
          applicationId,
          eventDocumentId: documentId,
          OR: [{ status: null }, { status: { in: ["PENDING_REVIEW", "RETURNED"] } }],
        },
        data,
      })
      if (updated.count === 1) return true
      const existing = await tx.applicationDocument.findUnique({
        where: { applicationId_eventDocumentId: { applicationId, eventDocumentId: documentId } },
        select: { id: true },
      })
      // A row that exists but did not match is an accepted file.
      if (existing) return false
      await tx.applicationDocument.create({
        data: { applicationId, eventDocumentId: documentId, ...data },
      })
      return true
    })
  }

  /** The participant takes back a file that still waits for a decision. */
  async removeUpload(
    applicationId: string,
    documentId: string,
    statuses: DocumentUploadStatus[] = ["PENDING_REVIEW"],
  ): Promise<boolean> {
    const result = await this.prisma.applicationDocument.updateMany({
      where: { applicationId, eventDocumentId: documentId, status: { in: statuses } },
      data: {
        fileName: null,
        contentType: null,
        data: null,
        uploadedAt: null,
        status: null,
        returnReason: null,
        decidedAt: null,
        decidedById: null,
      },
    })
    return result.count === 1
  }

  /** Decides a file that waits for review; a decision made meanwhile makes it match nothing. */
  async decide(
    applicationId: string,
    documentId: string,
    decision: { status: "ACCEPTED" | "RETURNED"; reason: string | null; by: string },
    now: Date,
    db: Db = this.prisma,
  ): Promise<boolean> {
    const result = await db.applicationDocument.updateMany({
      where: { applicationId, eventDocumentId: documentId, status: "PENDING_REVIEW" },
      data: {
        status: decision.status as DocumentUploadStatus,
        returnReason: decision.reason,
        decidedAt: now,
        decidedById: decision.by,
      },
    })
    return result.count === 1
  }

  async fileOf(applicationId: string, documentId: string): Promise<StoredFile | null> {
    const row = await this.prisma.applicationDocument.findUnique({
      where: { applicationId_eventDocumentId: { applicationId, eventDocumentId: documentId } },
      select: { fileName: true, contentType: true, data: true, status: true },
    })
    if (!row?.data || !row.contentType || !row.fileName || !row.status) return null
    return { fileName: row.fileName, contentType: row.contentType, data: row.data }
  }

  async documentName(documentId: string): Promise<string | null> {
    const row = await this.prisma.eventDocument.findUnique({
      where: { id: documentId },
      select: { name: true },
    })
    return row?.name ?? null
  }
}
