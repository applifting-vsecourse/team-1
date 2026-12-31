import {
  DocumentStateResponseDto,
  ReturnDocumentRequestDto,
  SetPaperRequestDto,
} from "@/modules/documents/controllers/dto/documents.dto"
import { sendDocumentFile } from "@/modules/documents/controllers/send-document-file"
import { DocumentsService } from "@/modules/documents/services/documents.service"
import { Auth } from "@/shared/auth/decorators/auth.decorator"
import { User } from "@/shared/auth/decorators/user.decorator"
import { Identity } from "@/shared/auth/domain/identity"
import { RequiresModule } from "@/shared/event-modules/requires-module.decorator"
import {
  Body,
  Controller,
  Delete,
  Get,
  Header,
  HttpCode,
  Param,
  Post,
  Put,
  Query,
  Res,
  StreamableFile,
  UsePipes,
  ValidationPipe,
} from "@nestjs/common"
import { ApiOperation, ApiProduces, ApiResponse, ApiTags } from "@nestjs/swagger"
import type { Response } from "express"

/** What one application handed in for the documents of its event, seen and decided by the organizer. */
@ApiTags("documents")
@RequiresModule("documentsLogistics")
@Auth("ORGANIZER")
@Controller("organizer/applications/:applicationId/documents")
@UsePipes(new ValidationPipe({ whitelist: true, forbidNonWhitelisted: true, transform: true }))
@ApiResponse({ status: 401, description: "Session required" })
@ApiResponse({ status: 403, description: "Application of another organization" })
export class OrganizerApplicationDocumentsController {
  constructor(private readonly documents: DocumentsService) {}

  @Get()
  @ApiOperation({ summary: "Every document of the event with what the application handed in" })
  @ApiResponse({ status: 200, type: [DocumentStateResponseDto] })
  async list(
    @User() user: Identity,
    @Param("applicationId") applicationId: string,
  ): Promise<DocumentStateResponseDto[]> {
    return (await this.documents.ofApplicationForOrganizer(user, applicationId)).map(
      DocumentStateResponseDto.fromDomain,
    )
  }

  @Put(":documentId/paper")
  @HttpCode(204)
  @ApiOperation({ summary: "Record the paper original as handed in, or cancel the record" })
  @ApiResponse({ status: 204 })
  async setPaper(
    @User() user: Identity,
    @Param("applicationId") applicationId: string,
    @Param("documentId") documentId: string,
    @Body() body: SetPaperRequestDto,
  ): Promise<void> {
    await this.documents.setPaper(user, applicationId, documentId, body.isSubmitted)
  }

  @Get(":documentId/file")
  @Header("Cache-Control", "private, no-store")
  @Header("Access-Control-Expose-Headers", "Content-Disposition")
  @Header("X-Content-Type-Options", "nosniff")
  @ApiOperation({
    summary:
      "Open the uploaded file; every opening is recorded as an access to health data (D-326)",
  })
  @ApiProduces("application/pdf", "image/jpeg", "image/png")
  @ApiResponse({ status: 403, description: "Foreign application or no file" })
  async file(
    @User() user: Identity,
    @Param("applicationId") applicationId: string,
    @Param("documentId") documentId: string,
    @Query("download") download: string | undefined,
    @Res({ passthrough: true }) response: Response,
  ): Promise<StreamableFile> {
    return sendDocumentFile(
      await this.documents.openForOrganizer(user, applicationId, documentId),
      download,
      response,
    )
  }

  @Delete(":documentId/file")
  @HttpCode(204)
  @ApiOperation({
    summary: "Delete the uploaded file in any state; the document is outstanding again",
  })
  @ApiResponse({ status: 204 })
  @ApiResponse({ status: 403, description: "Foreign application or no file" })
  async deleteFile(
    @User() user: Identity,
    @Param("applicationId") applicationId: string,
    @Param("documentId") documentId: string,
  ): Promise<void> {
    await this.documents.deleteFile(user, applicationId, documentId)
  }

  @Post(":documentId/accept")
  @HttpCode(204)
  @ApiOperation({ summary: "Accept the file; it then replaces the paper" })
  @ApiResponse({ status: 204 })
  @ApiResponse({ status: 409, description: "DOCUMENT_NOT_PENDING" })
  async accept(
    @User() user: Identity,
    @Param("applicationId") applicationId: string,
    @Param("documentId") documentId: string,
  ): Promise<void> {
    await this.documents.accept(user, applicationId, documentId)
  }

  @Post(":documentId/return")
  @HttpCode(204)
  @ApiOperation({
    summary: "Return the file with a reason; the applicant gets an e-mail without the reason",
  })
  @ApiResponse({ status: 204 })
  @ApiResponse({ status: 409, description: "DOCUMENT_NOT_PENDING" })
  async returnDocument(
    @User() user: Identity,
    @Param("applicationId") applicationId: string,
    @Param("documentId") documentId: string,
    @Body() body: ReturnDocumentRequestDto,
  ): Promise<void> {
    await this.documents.returnDocument(user, applicationId, documentId, body.reason)
  }
}
