import { ApiProperty } from "@nestjs/swagger"

export class RefundPreviewResponseDto {
  @ApiProperty({ description: "Overpayment the refund was split over" })
  overpaymentCzk!: number

  @ApiProperty({ description: "Kept amount the refund was split over" })
  retainedCzk!: number

  @ApiProperty({ description: "The part of the refund taken from the kept amount" })
  fromRetainedCzk!: number

  @ApiProperty()
  overpaymentAfterCzk!: number

  @ApiProperty()
  retainedAfterCzk!: number
}
