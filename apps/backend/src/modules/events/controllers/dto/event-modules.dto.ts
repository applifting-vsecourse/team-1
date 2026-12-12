import { EventModules } from "@/modules/events/domain/event-modules"
import { ApiProperty } from "@nestjs/swagger"
import { IsBoolean } from "class-validator"

/** The paid modules of an event (D-320). The base is always on and is not part of the body. */
export class EventModulesDto implements EventModules {
  @ApiProperty({ description: "QR payments, payment records, bank statement import, reminders." })
  @IsBoolean()
  payments!: boolean

  @ApiProperty({ description: "Documents, transport, meals, program, noticeboard." })
  @IsBoolean()
  documentsLogistics!: boolean

  @ApiProperty({ description: "Costs, event result, break-even." })
  @IsBoolean()
  economics!: boolean
}
