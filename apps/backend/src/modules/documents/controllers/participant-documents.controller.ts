import { DocumentUploadInterceptor } from "@/modules/documents/controllers/document-upload.interceptor"
import { DocumentStateResponseDto } from "@/modules/documents/controllers/dto/documents.dto"
import { sendDocumentFile } from "@/modules/documents/controllers/send-document-file"
import { UploadedDocumentFile } from "@/modules/documents/domain/document"
import { DocumentsService } from "@/modules/documents/services/documents.service"
import { Auth } from "@/shared/auth/decorators/auth.decorator"
import { User } from "@/shared/auth/decorators/user.decorator"
import { Identity } from "@/shared/auth/domain/identity"
import { AppException } from "@/shared/errors/app.exception"
import { RequiresModule } from "@/shared/event-modules/requires-module.decorator"
import {
  Controller,
  Delete,
  Get,
  Header,
  HttpCode,
  HttpStatus,
  Param,
  Put,
  Query,
  Res,
  StreamableFile,
  UploadedFile,
  UseInterceptors,
} from "@nestjs/common"
import { ApiConsumes, ApiOperation, ApiProduces, ApiResponse, ApiTags } from "@nestjs/swagger"
import type { Response } from "express"

/** The applicant's own documents: the forms to print and the files to send in. */
@ApiTags("documents")
@RequiresModule("documentsLogistics")
@Auth("PARTICIPANT")
@Controller("participant/applications/:applicationId/documents")
@ApiResponse({ status: 401, description: "Session required" })
@ApiResponse({
  status: 403,
  description: "Wrong account type or not the participant's application",
})
export class ParticipantDocumentsController {
  constructor(private readonly documents: DocumentsService) {}

  @Get()
  @ApiOperation({ summary: "Documents of the event and what this application handed in" })
  @ApiResponse({ status: 200, type: [DocumentStateResponseDto] })
  async list(
    @User() user: Identity,
    @Param("applicationId") applicationId: string,
  ): Promise<DocumentStateResponseDto[]> {
    return (await this.documents.ofApplication(user, applicationId)).map(
      DocumentStateResponseDto.fromDomain,
    )
  }

  @Get(":documentId/form")
  @Header("Cache-Control", "private, no-store")
  @Header("Access-Control-Expose-Headers", "Content-Disposition")
  @Header("X-Content-Type-Options", "nosniff")
  @ApiOperation({ summary: "The form to print" })
  @ApiProduces("application/pdf")
  async form(
    @User() user: Identity,
    @Param("applicationId") applicationId: string,
    @Param("documentId") documentId: string,
    @Query("download") download: string | undefined,
    @Res({ passthrough: true }) response: Response,
  ): Promise<StreamableFile> {
    return sendDocumentFile(
      await this.documents.formForParticipant(user, applicationId, documentId),
      download,
      response,
    )
  }

  @Get(":documentId/file")
  @Header("Cache-Control", "private, no-store")
  @Header("Access-Control-Expose-Headers", "Content-Disposition")
  @Header("X-Content-Type-Options", "nosniff")
  @ApiOperation({ summary: "The file the applicant sent in" })
  @ApiProduces("application/pdf", "image/jpeg", "image/png")
  async file(
    @User() user: Identity,
    @Param("applicationId") applicationId: string,
    @Param("documentId") documentId: string,
    @Query("download") download: string | undefined,
    @Res({ passthrough: true }) response: Response,
  ): Promise<StreamableFile> {
    return sendDocumentFile(
      await this.documents.ownFile(user, applicationId, documentId),
      download,
      response,
    )
  }

  @Put(":documentId/file")
  @HttpCode(204)
  @UseInterceptors(DocumentUploadInterceptor("file", false))
  @ApiConsumes("multipart/form-data")
  @ApiOperation({
    summary: "Send in a PDF, JPG, PNG or HEIC up to 10 MB; it replaces a waiting or returned one",
  })
  @ApiResponse({ status: 204 })
  @ApiResponse({ status: 400, description: "DOCUMENT_FILE_INVALID_TYPE / DOCUMENT_FILE_TOO_LARGE" })
  @ApiResponse({ status: 409, description: "DOCUMENT_UPLOAD_NOT_ACCEPTED / DOCUMENT_FILE_DECIDED" })
  async upload(
    @User() user: Identity,
    @Param("applicationId") applicationId: string,
    @Param("documentId") documentId: string,
    @UploadedFile() file?: UploadedDocumentFile,
  ): Promise<void> {
    if (!file) throw new AppException(HttpStatus.BAD_REQUEST, "VALIDATION_FAILED")
    await this.documents.upload(user, applicationId, documentId, file)
  }

  @Delete(":documentId/file")
  @HttpCode(204)
  @ApiOperation({ summary: "Take back a file that still waits for the organizer's decision" })
  @ApiResponse({ status: 204 })
  @ApiResponse({ status: 409, description: "DOCUMENT_FILE_DECIDED" })
  async remove(
    @User() user: Identity,
    @Param("applicationId") applicationId: string,
    @Param("documentId") documentId: string,
  ): Promise<void> {
    await this.documents.remove(user, applicationId, documentId)
  }
}
