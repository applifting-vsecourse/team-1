import {
  canRemoveUpload,
  canUpload,
  DocumentProgress,
  DocumentState,
  DocumentUploadStatus,
  MAX_DOCUMENT_NAME_LENGTH,
  MAX_RETURN_REASON_LENGTH,
} from "@/modules/documents/domain/document"
import { EventDocumentRow } from "@/modules/documents/repositories/documents.repository"
import { ApiProperty, ApiPropertyOptional } from "@nestjs/swagger"
import { Transform } from "class-transformer"
import { IsBoolean, IsOptional, IsString, Matches, MaxLength, MinLength } from "class-validator"

const trim = ({ value }: { value: unknown }) => (typeof value === "string" ? value.trim() : value)

export class EventDocumentResponseDto {
  @ApiProperty()
  id!: string

  @ApiProperty()
  name!: string

  @ApiProperty({ type: String, nullable: true, example: "2027-06-30" })
  dueDate!: string | null

  @ApiProperty({ description: "A PDF form to print is attached" })
  hasForm!: boolean

  @ApiProperty({ type: String, nullable: true })
  formFileName!: string | null

  @ApiProperty({ description: '"Nahrává se online"' })
  acceptsUpload!: boolean

  @ApiProperty({ description: "Applications that uploaded a file, whatever its state" })
  uploadedCount!: number

  static fromDomain(row: EventDocumentRow): EventDocumentResponseDto {
    return {
      id: row.id,
      name: row.name,
      dueDate: row.dueDate,
      hasForm: row.hasForm,
      formFileName: row.formFileName,
      acceptsUpload: row.acceptsUpload,
      uploadedCount: row.uploadedCount,
    }
  }
}

/** The data of a document; with a form they travel as JSON in the field `payload` of a multipart request. */
export class DocumentRequestDto {
  @ApiProperty({ maxLength: MAX_DOCUMENT_NAME_LENGTH })
  @Transform(trim)
  @IsString()
  @MinLength(1)
  @MaxLength(MAX_DOCUMENT_NAME_LENGTH)
  name!: string

  @ApiPropertyOptional({ type: String, nullable: true, example: "2027-06-30" })
  @IsOptional()
  @Matches(/^\d{4}-\d{2}-\d{2}$/)
  dueDate?: string | null

  @ApiPropertyOptional()
  @IsOptional()
  @IsBoolean()
  acceptsUpload?: boolean

  @ApiPropertyOptional({ description: "Drops the attached form (not with a new one)" })
  @IsOptional()
  @IsBoolean()
  removeForm?: boolean
}

export class DocumentUploadResponseDto {
  @ApiProperty()
  fileName!: string

  @ApiProperty({ enum: ["application/pdf", "image/jpeg", "image/png"] })
  contentType!: string

  @ApiProperty()
  uploadedAt!: Date

  @ApiProperty({ enum: ["PENDING_REVIEW", "RETURNED", "ACCEPTED"] })
  status!: DocumentUploadStatus

  @ApiProperty({
    type: String,
    nullable: true,
    description: "Shown in the application, never in an e-mail",
  })
  returnReason!: string | null
}

export class DocumentStateResponseDto {
  @ApiProperty()
  id!: string

  @ApiProperty()
  name!: string

  @ApiProperty({ type: String, nullable: true, example: "2027-06-30" })
  dueDate!: string | null

  @ApiProperty()
  hasForm!: boolean

  @ApiProperty({ type: String, nullable: true })
  formFileName!: string | null

  @ApiProperty()
  acceptsUpload!: boolean

  @ApiProperty({ type: Date, nullable: true })
  paperSubmittedAt!: Date | null

  @ApiProperty({ type: String, nullable: true })
  paperSubmittedBy!: string | null

  @ApiProperty({ type: DocumentUploadResponseDto, nullable: true })
  upload!: DocumentUploadResponseDto | null

  @ApiProperty({ enum: ["HANDED_IN", "PENDING_REVIEW", "RETURNED", "MISSING"] })
  progress!: DocumentProgress

  @ApiProperty({ description: "Not handed in and past the deadline" })
  isOverdue!: boolean

  @ApiProperty({ description: "The participant may send a file in (also a replacement)" })
  canUpload!: boolean

  @ApiProperty({ description: "The participant may take the waiting file back" })
  canRemove!: boolean

  static fromDomain(state: DocumentState): DocumentStateResponseDto {
    return {
      ...state,
      upload: state.upload
        ? {
            fileName: state.upload.fileName,
            contentType: state.upload.contentType,
            uploadedAt: state.upload.uploadedAt,
            status: state.upload.status,
            returnReason: state.upload.returnReason,
          }
        : null,
      canUpload: canUpload(state, state.upload?.status ?? null),
      canRemove: canRemoveUpload(state.upload?.status ?? null),
    }
  }
}

export class SetPaperRequestDto {
  @ApiProperty({ description: "true records the paper as handed in, false cancels the record" })
  @IsBoolean()
  isSubmitted!: boolean
}

export class ReturnDocumentRequestDto {
  @ApiProperty({ maxLength: MAX_RETURN_REASON_LENGTH })
  @Transform(trim)
  @IsString()
  @MinLength(1)
  @MaxLength(MAX_RETURN_REASON_LENGTH)
  reason!: string
}
