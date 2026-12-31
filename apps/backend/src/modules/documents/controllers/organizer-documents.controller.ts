import { DocumentUploadInterceptor } from "@/modules/documents/controllers/document-upload.interceptor"
import {
  DocumentRequestDto,
  EventDocumentResponseDto,
} from "@/modules/documents/controllers/dto/documents.dto"
import { sendDocumentFile } from "@/modules/documents/controllers/send-document-file"
import { UploadedDocumentFile } from "@/modules/documents/domain/document"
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
  UploadedFile,
  UseInterceptors,
  UsePipes,
  ValidationPipe,
} from "@nestjs/common"
import { ApiConsumes, ApiOperation, ApiProduces, ApiResponse, ApiTags } from "@nestjs/swagger"
import type { Response } from "express"

/** The documents an event asks for (Nastavení akce). Without a form the body is plain JSON. */
@ApiTags("documents")
@RequiresModule("documentsLogistics")
@Auth("ORGANIZER")
@Controller("organizer/events/:eventId/documents")
@UsePipes(new ValidationPipe({ whitelist: true, forbidNonWhitelisted: true, transform: true }))
@ApiResponse({ status: 401, description: "Session required" })
@ApiResponse({ status: 403, description: "Foreign or missing event or document" })
export class OrganizerDocumentsController {
  constructor(private readonly documents: DocumentsService) {}

  @Get()
  @ApiOperation({ summary: "Documents of the event in their order" })
  @ApiResponse({ status: 200, type: [EventDocumentResponseDto] })
  async list(
    @User() user: Identity,
    @Param("eventId") eventId: string,
  ): Promise<EventDocumentResponseDto[]> {
    return (await this.documents.list(user, eventId)).map(EventDocumentResponseDto.fromDomain)
  }

  @Post()
  @HttpCode(201)
  @UseInterceptors(DocumentUploadInterceptor("form", true))
  @ApiConsumes("application/json", "multipart/form-data")
  @ApiOperation({
    summary:
      "Add a document; the optional form is a PDF in the field `form`, the data are in `payload`",
  })
  @ApiResponse({ status: 201, description: "The ID of the new document" })
  @ApiResponse({ status: 400, description: "DOCUMENT_FORM_INVALID_TYPE / DOCUMENT_FILE_TOO_LARGE" })
  async create(
    @User() user: Identity,
    @Param("eventId") eventId: string,
    @Body() body: DocumentRequestDto,
    @UploadedFile() form?: UploadedDocumentFile,
  ): Promise<{ id: string }> {
    return { id: await this.documents.create(user, eventId, body, form) }
  }

  @Put(":documentId")
  @HttpCode(204)
  @UseInterceptors(DocumentUploadInterceptor("form", true))
  @ApiConsumes("application/json", "multipart/form-data")
  @ApiOperation({ summary: "Change a document, replace or drop its form" })
  @ApiResponse({ status: 204 })
  @ApiResponse({
    status: 409,
    description: "DOCUMENT_UPLOAD_IN_USE: a file is uploaded, so the online upload stays on",
  })
  async update(
    @User() user: Identity,
    @Param("eventId") eventId: string,
    @Param("documentId") documentId: string,
    @Body() body: DocumentRequestDto,
    @UploadedFile() form?: UploadedDocumentFile,
  ): Promise<void> {
    await this.documents.update(user, eventId, documentId, body, form, body.removeForm === true)
  }

  @Delete(":documentId")
  @HttpCode(204)
  @ApiOperation({ summary: "Remove a document nobody has uploaded or handed in yet" })
  @ApiResponse({ status: 204 })
  @ApiResponse({ status: 409, description: "DOCUMENT_IN_USE: something was uploaded or handed in" })
  async remove(
    @User() user: Identity,
    @Param("eventId") eventId: string,
    @Param("documentId") documentId: string,
  ): Promise<void> {
    await this.documents.delete(user, eventId, documentId)
  }

  @Get(":documentId/form")
  @Header("Cache-Control", "private, no-store")
  @Header("Access-Control-Expose-Headers", "Content-Disposition")
  @Header("X-Content-Type-Options", "nosniff")
  @ApiOperation({ summary: "The form to print" })
  @ApiProduces("application/pdf")
  async form(
    @User() user: Identity,
    @Param("eventId") eventId: string,
    @Param("documentId") documentId: string,
    @Query("download") download: string | undefined,
    @Res({ passthrough: true }) response: Response,
  ): Promise<StreamableFile> {
    return sendDocumentFile(
      await this.documents.formForOrganizer(user, eventId, documentId),
      download,
      response,
    )
  }
}
