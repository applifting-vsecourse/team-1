import { PrismaEmailJobRepository } from "@/core/email/queue/prisma-email-job.repository"
import { PrismaService } from "@/core/prisma/prisma.service"
import { editorOf } from "@/modules/applications/domain/application-scope"
import { todayInPrague } from "@/modules/applications/domain/waitlist-expiry"
import {
  canRemoveUpload,
  canStopAcceptingUploads,
  checkDocumentFile,
  CheckedDocumentFile,
  DocumentState,
  FormChange,
  MAX_RETURN_REASON_LENGTH,
  normalizeDocumentInput,
  StoredDocumentType,
  UploadedDocumentFile,
} from "@/modules/documents/domain/document"
import {
  DocumentApplication,
  DocumentsRepository,
  EventDocumentRow,
  StoredFile,
} from "@/modules/documents/repositories/documents.repository"
import { heicToJpeg, jpegName } from "@/modules/documents/services/heic"
import { recordHealthAccess } from "@/modules/health-access/repositories/health-access-log"
import { queuedEmailJob } from "@/modules/participants/domain/queued-email"
import { QueuedEmailDispatcher } from "@/modules/participants/services/queued-email.dispatcher"
import { Identity } from "@/shared/auth/domain/identity"
import { AppException } from "@/shared/errors/app.exception"
import { OrganizationAccessService } from "@/shared/organization-access/organization-access.service"
import { HttpStatus, Injectable } from "@nestjs/common"

export type DocumentFields = { name?: string; dueDate?: string | null; acceptsUpload?: boolean }

@Injectable()
export class DocumentsService {
  constructor(
    private readonly repository: DocumentsRepository,
    private readonly access: OrganizationAccessService,
    private readonly prisma: PrismaService,
    private readonly emailJobs: PrismaEmailJobRepository,
    private readonly emailQueue: QueuedEmailDispatcher,
  ) {}

  private forbidden(): AppException {
    return new AppException(HttpStatus.FORBIDDEN, "FORBIDDEN")
  }

  // ---- the documents of an event (organizer, Nastavení akce) ----

  async list(user: Identity, eventId: string): Promise<EventDocumentRow[]> {
    await this.access.assertCanAccessEvent(user, eventId)
    return this.repository.listForEvent(eventId)
  }

  async create(
    user: Identity,
    eventId: string,
    fields: DocumentFields,
    form: UploadedDocumentFile | undefined,
  ): Promise<string> {
    await this.access.assertCanAccessEvent(user, eventId)
    const input = normalizeDocumentInput(fields)
    if (!input) throw new AppException(HttpStatus.BAD_REQUEST, "VALIDATION_FAILED")
    return this.repository.create(eventId, input, form ? checkDocumentFile(form, "FORM") : null)
  }

  async update(
    user: Identity,
    eventId: string,
    documentId: string,
    fields: DocumentFields,
    form: UploadedDocumentFile | undefined,
    removeForm: boolean,
  ): Promise<void> {
    await this.access.assertCanAccessEvent(user, eventId)
    const current = await this.repository.findForEvent(eventId, documentId)
    if (!current) throw this.forbidden()
    const input = normalizeDocumentInput(fields)
    if (!input || (form && removeForm)) {
      throw new AppException(HttpStatus.BAD_REQUEST, "VALIDATION_FAILED")
    }
    const change: FormChange = form
      ? { kind: "SET", file: checkDocumentFile(form, "FORM") }
      : removeForm
        ? { kind: "REMOVE" }
        : { kind: "KEEP" }
    // The switch is turned off in one guarded statement below, so a file that arrives meanwhile is
    // not left without a way to be decided.
    const turnsOff = current.acceptsUpload && !input.acceptsUpload
    if (turnsOff && !canStopAcceptingUploads(current.uploadedCount)) {
      throw new AppException(HttpStatus.CONFLICT, "DOCUMENT_UPLOAD_IN_USE")
    }
    await this.prisma.$transaction(async (tx) => {
      if (turnsOff && !(await this.repository.stopAcceptingUploads(documentId, tx))) {
        throw new AppException(HttpStatus.CONFLICT, "DOCUMENT_UPLOAD_IN_USE")
      }
      await this.repository.update(documentId, input, change, tx)
    })
  }

  /** Removes a document nobody has uploaded or handed in on paper; otherwise the data would go with it. */
  async delete(user: Identity, eventId: string, documentId: string): Promise<void> {
    await this.access.assertCanAccessEvent(user, eventId)
    if (!(await this.repository.findForEvent(eventId, documentId))) throw this.forbidden()
    if (!(await this.repository.deleteUnused(eventId, documentId))) {
      throw new AppException(HttpStatus.CONFLICT, "DOCUMENT_IN_USE")
    }
  }

  /** The form to print: the organizer of the event opens it from the settings. */
  async formForOrganizer(user: Identity, eventId: string, documentId: string): Promise<StoredFile> {
    await this.access.assertCanAccessEvent(user, eventId)
    return this.found(await this.repository.formOf(eventId, documentId))
  }

  // ---- one application (organizer) ----

  private async organizerApplication(
    user: Identity,
    applicationId: string,
  ): Promise<DocumentApplication> {
    const { organizationId } = await this.access.assertCanAccessApplication(user, applicationId)
    return this.found(await this.repository.findApplication({ organizationId }, applicationId))
  }

  async ofApplicationForOrganizer(user: Identity, applicationId: string): Promise<DocumentState[]> {
    const application = await this.organizerApplication(user, applicationId)
    return this.repository.statesOf(application.id, application.eventId, todayInPrague(new Date()))
  }

  async setPaper(
    user: Identity,
    applicationId: string,
    documentId: string,
    isSubmitted: boolean,
  ): Promise<void> {
    const application = await this.organizerApplication(user, applicationId)
    if (!(await this.repository.hasDocument(application.eventId, documentId))) {
      throw this.forbidden()
    }
    await this.repository.setPaper(
      application.id,
      documentId,
      isSubmitted ? user.id : null,
      new Date(),
    )
  }

  /**
   * Opens the uploaded file for the organizer. The opening is recorded first, as an access to
   * health data (D-326, D-394): the file may be a doctor's statement.
   */
  async openForOrganizer(
    user: Identity,
    applicationId: string,
    documentId: string,
  ): Promise<StoredFile> {
    const application = await this.organizerApplication(user, applicationId)
    const file = this.found(await this.repository.fileOf(application.id, documentId))
    await recordHealthAccess(this.prisma, [
      {
        organizationId: application.organizationId,
        applicationId: application.id,
        actor: editorOf(user),
        kind: "VIEWED",
        subject: "DOCUMENT",
        termId: null,
      },
    ])
    return file
  }

  /** The organizer deletes the uploaded file in any state; the document is then outstanding again. */
  async deleteFile(user: Identity, applicationId: string, documentId: string): Promise<void> {
    const application = await this.organizerApplication(user, applicationId)
    const removed = await this.repository.removeUpload(application.id, documentId, [
      "PENDING_REVIEW",
      "RETURNED",
      "ACCEPTED",
    ])
    if (!removed) throw this.forbidden()
  }

  async accept(user: Identity, applicationId: string, documentId: string): Promise<void> {
    const application = await this.organizerApplication(user, applicationId)
    const decided = await this.repository.decide(
      application.id,
      documentId,
      { status: "ACCEPTED", reason: null, by: user.id },
      new Date(),
    )
    if (!decided) throw new AppException(HttpStatus.CONFLICT, "DOCUMENT_NOT_PENDING")
  }

  /**
   * Returns the file with a reason. The reason stays in the application, the e-mail only says that
   * the document came back (D-394); both are stored together, so a return never goes unannounced.
   */
  async returnDocument(
    user: Identity,
    applicationId: string,
    documentId: string,
    rawReason: string,
  ): Promise<void> {
    const application = await this.organizerApplication(user, applicationId)
    const reason = rawReason.trim()
    if (reason.length === 0 || Array.from(reason).length > MAX_RETURN_REASON_LENGTH) {
      throw new AppException(HttpStatus.BAD_REQUEST, "VALIDATION_FAILED")
    }
    const documentName = await this.repository.documentName(documentId)
    if (!documentName) throw this.forbidden()
    const now = new Date()
    await this.prisma.$transaction(async (tx) => {
      const decided = await this.repository.decide(
        application.id,
        documentId,
        { status: "RETURNED", reason, by: user.id },
        now,
        tx,
      )
      if (!decided) throw new AppException(HttpStatus.CONFLICT, "DOCUMENT_NOT_PENDING")
      await this.emailJobs.enqueue(tx, [
        queuedEmailJob(
          {
            organizationId: application.organizationId,
            eventId: application.eventId,
            applicationId: application.id,
          },
          `document-returned:${application.id}:${documentId}:${now.getTime()}`,
          {
            template: "DOCUMENT_RETURNED",
            data: {
              email: application.email,
              accessToken: application.accessToken,
              locale: application.locale,
              eventName: application.eventName,
              organizationName: application.organizationName,
              participant: application.participant,
              documentName,
            },
            basis: {
              applicationId: application.id,
              eventDocumentId: documentId,
              decidedAt: now.toISOString(),
            },
          },
        ),
      ])
    })
    this.emailQueue.kick()
  }

  // ---- the participant's own application ----

  private async ownApplication(
    user: Identity,
    applicationId: string,
  ): Promise<DocumentApplication> {
    return this.found(await this.repository.findApplication({ userId: user.id }, applicationId))
  }

  /** Someone else's application and a missing one look the same: 403 with no content. */
  private found<T>(value: T | null): T {
    if (value === null) throw this.forbidden()
    return value
  }

  async ofApplication(user: Identity, applicationId: string): Promise<DocumentState[]> {
    const application = await this.ownApplication(user, applicationId)
    // An application with nothing left in any term is asked for nothing.
    if (!application.takesPart) return []
    return this.repository.statesOf(application.id, application.eventId, todayInPrague(new Date()))
  }

  /** Anyone with the application may print the form of a document of its event. */
  async formForParticipant(
    user: Identity,
    applicationId: string,
    documentId: string,
  ): Promise<StoredFile> {
    const application = await this.ownApplication(user, applicationId)
    return this.found(await this.repository.formOf(application.eventId, documentId))
  }

  async ownFile(user: Identity, applicationId: string, documentId: string): Promise<StoredFile> {
    const application = await this.ownApplication(user, applicationId)
    return this.found(await this.repository.fileOf(application.id, documentId))
  }

  async upload(
    user: Identity,
    applicationId: string,
    documentId: string,
    file: UploadedDocumentFile,
  ): Promise<void> {
    const application = await this.ownApplication(user, applicationId)
    if (!application.takesPart) throw this.forbidden()
    const accepts = await this.repository.acceptsUpload(application.eventId, documentId)
    if (accepts === null) throw this.forbidden()
    if (!accepts) throw new AppException(HttpStatus.CONFLICT, "DOCUMENT_UPLOAD_NOT_ACCEPTED")
    const stored = await this.storable(checkDocumentFile(file, "UPLOAD"))
    const saved = await this.repository.storeUpload(application.id, documentId, stored, new Date())
    if (!saved) throw new AppException(HttpStatus.CONFLICT, "DOCUMENT_FILE_DECIDED")
  }

  /** HEIC becomes JPEG here, so what is stored is something the organizer can open. */
  private async storable(file: CheckedDocumentFile): Promise<{
    fileName: string
    contentType: StoredDocumentType
    data: Uint8Array<ArrayBuffer>
  }> {
    if (file.contentType !== "image/heic") {
      return { ...file, contentType: file.contentType }
    }
    return {
      fileName: jpegName(file.fileName),
      contentType: "image/jpeg",
      data: await heicToJpeg(file.data, file.fileName),
    }
  }

  async remove(user: Identity, applicationId: string, documentId: string): Promise<void> {
    const application = await this.ownApplication(user, applicationId)
    const states = await this.repository.statesOf(
      application.id,
      application.eventId,
      todayInPrague(new Date()),
    )
    const state = states.find(({ id }) => id === documentId)
    if (!state) throw this.forbidden()
    if (!canRemoveUpload(state.upload?.status ?? null)) {
      throw new AppException(HttpStatus.CONFLICT, "DOCUMENT_FILE_DECIDED")
    }
    // Between the read and this statement the organizer may have decided; then nothing matches.
    if (!(await this.repository.removeUpload(application.id, documentId))) {
      throw new AppException(HttpStatus.CONFLICT, "DOCUMENT_FILE_DECIDED")
    }
  }
}
