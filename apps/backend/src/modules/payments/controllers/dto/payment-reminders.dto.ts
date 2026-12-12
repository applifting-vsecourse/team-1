import { ReminderPreview, ReminderRow } from "@/modules/payments/services/payment-reminders.service"
import { ApiProperty } from "@nestjs/swagger"
import { ArrayMaxSize, ArrayMinSize, IsArray, IsBoolean, IsString } from "class-validator"

export class SendPaymentRemindersRequestDto {
  @ApiProperty({
    description: "Application terms to remind; every one must be waiting for a reminder",
  })
  @IsArray()
  @ArrayMinSize(1)
  @ArrayMaxSize(1000)
  @IsString({ each: true })
  applicationTermIds!: string[]
}

export class SetAutomaticPaymentReminderRequestDto {
  @ApiProperty()
  @IsBoolean()
  isEnabled!: boolean
}

export class SetApplicationPaymentReminderRequestDto {
  @ApiProperty({ description: "False switches the reminder off for the whole application" })
  @IsBoolean()
  isEnabled!: boolean
}

export class PaymentReminderRowResponseDto {
  @ApiProperty() applicationId!: string
  @ApiProperty() applicationTermId!: string
  @ApiProperty() firstName!: string
  @ApiProperty() lastName!: string
  @ApiProperty() termNumber!: number
  @ApiProperty({ nullable: true, type: String }) termName!: string | null
  @ApiProperty() startsOn!: string
  @ApiProperty() endsOn!: string
  @ApiProperty() owedCzk!: number

  static fromDomain(row: ReminderRow): PaymentReminderRowResponseDto {
    return {
      ...row,
      startsOn: row.startsOn.toISOString().slice(0, 10),
      endsOn: row.endsOn.toISOString().slice(0, 10),
    }
  }
}

export class PaymentReminderRowsResponseDto {
  @ApiProperty({ type: [PaymentReminderRowResponseDto] })
  rows!: PaymentReminderRowResponseDto[]

  static fromDomain(rows: ReminderRow[]): PaymentReminderRowsResponseDto {
    return { rows: rows.map(PaymentReminderRowResponseDto.fromDomain) }
  }
}

export class PaymentReminderPreviewResponseDto {
  @ApiProperty({ type: [PaymentReminderRowResponseDto] })
  rows!: PaymentReminderRowResponseDto[]

  @ApiProperty({ description: "Applications that would get the reminder at once" })
  applications!: number

  static fromDomain(preview: ReminderPreview): PaymentReminderPreviewResponseDto {
    return {
      applications: preview.applications,
      rows: preview.rows.map(PaymentReminderRowResponseDto.fromDomain),
    }
  }
}

export class SetAutomaticPaymentReminderResponseDto {
  @ApiProperty({ description: "Applications that got the reminder because of the switch" })
  sent!: number
}
