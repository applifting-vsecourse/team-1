import { ApiProperty } from "@nestjs/swagger"

export class RefundPreviewResponseDto {
  @ApiProperty({ description: "The part of the refund taken from the kept amount" })
  fromRetainedCzk!: number

  @ApiProperty()
  overpaymentAfterCzk!: number

  @ApiProperty()
  retainedAfterCzk!: number
}
