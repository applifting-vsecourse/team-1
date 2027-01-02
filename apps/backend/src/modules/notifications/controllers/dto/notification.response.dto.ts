import { Notification } from "@/modules/notifications/domain/notification"
import { ApiProperty } from "@nestjs/swagger"

export class NotificationParamsDto {
  @ApiProperty({ required: false }) eventId?: string
  @ApiProperty({
    required: false,
    description: "Undelivered e-mails since the previous notification was read",
  })
  count?: number
  @ApiProperty() eventName!: string
  @ApiProperty() participantName!: string
  @ApiProperty({ required: false, description: "Distinguishes namesakes on the same account" })
  applicationCode?: string
  @ApiProperty({ required: false }) termId?: string
  @ApiProperty({ required: false }) termName?: string
  @ApiProperty({ required: false, description: "Term number when dates coincide" })
  termNumber?: number
  @ApiProperty({ required: false, description: "Removed ride; omitted for own transport" })
  transportName?: string
  @ApiProperty({ required: false }) departurePlace?: string
  @ApiProperty({ required: false, format: "date-time" }) departureAt?: string
  @ApiProperty({ required: false, description: "ISO day of the term, when this is about a term" })
  termStartsOn?: string
  @ApiProperty({ required: false }) termEndsOn?: string
  @ApiProperty({ required: false, description: "STATUS_CHANGED: status before the change" })
  fromStatus?: string
  @ApiProperty({ required: false, description: "STATUS_CHANGED: status after the change" })
  toStatus?: string
  @ApiProperty({ required: false, description: "PAYMENT: amount of the receipt in the term" })
  amountCzk?: number
  @ApiProperty({ required: false, description: "PAYMENT: what is owed in the term afterwards" })
  owedCzk?: number
  @ApiProperty({ required: false, description: "BOARD: the post the notification leads to" })
  postId?: string
  @ApiProperty({ required: false, description: "BOARD: the title of the post" })
  postTitle?: string
}

export class NotificationResponseDto {
  @ApiProperty() id!: string
  @ApiProperty({ enum: ["STATUS_CHANGED", "PAYMENT", "REQUEST", "BOARD", "EMAIL_DELIVERY"] })
  type!: string
  @ApiProperty({ description: "The copy is composed from the kind and params by the frontend" })
  kind!: string
  @ApiProperty({ nullable: true, type: String }) applicationId!: string | null
  @ApiProperty({ type: NotificationParamsDto }) params!: NotificationParamsDto
  @ApiProperty() createdAt!: string
  @ApiProperty({ nullable: true, type: String, description: "Null = unread" })
  readAt!: string | null

  static fromDomain(notification: Notification): NotificationResponseDto {
    return {
      id: notification.id,
      type: notification.type,
      kind: notification.kind,
      applicationId: notification.applicationId,
      params: notification.params,
      createdAt: notification.createdAt.toISOString(),
      readAt: notification.readAt?.toISOString() ?? null,
    }
  }
}

export class UnreadCountResponseDto {
  @ApiProperty() count!: number
}
