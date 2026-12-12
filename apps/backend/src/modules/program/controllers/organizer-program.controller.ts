import {
  CreatedProgramBlockDto,
  EventProgramResponseDto,
  ProgramBlockRequestDto,
  ProgramCopyRequestDto,
  ProgramCopyResponseDto,
  ProgramDayCopyRequestDto,
} from "@/modules/program/controllers/dto/program.dto"
import { ProgramService } from "@/modules/program/services/program.service"
import { Auth } from "@/shared/auth/decorators/auth.decorator"
import { User } from "@/shared/auth/decorators/user.decorator"
import { Identity } from "@/shared/auth/domain/identity"
import { RequiresModule } from "@/shared/event-modules/requires-module.decorator"
import {
  Body,
  Controller,
  Delete,
  Get,
  HttpCode,
  Param,
  Post,
  Put,
  UsePipes,
  ValidationPipe,
} from "@nestjs/common"
import { ApiOperation, ApiResponse, ApiTags } from "@nestjs/swagger"

@ApiTags("program")
@RequiresModule("documentsLogistics")
@Auth("ORGANIZER")
@Controller("organizer/events/:eventId/program")
@UsePipes(new ValidationPipe({ whitelist: true, forbidNonWhitelisted: true, transform: true }))
@ApiResponse({ status: 401, description: "Session required" })
@ApiResponse({ status: 403, description: "Wrong account type, foreign or missing record" })
export class OrganizerProgramController {
  constructor(private readonly program: ProgramService) {}

  @Get()
  @ApiOperation({ summary: "Program of every active term of the event, by day and time (US-66)" })
  @ApiResponse({ status: 200, type: EventProgramResponseDto })
  async list(
    @User() user: Identity,
    @Param("eventId") eventId: string,
  ): Promise<EventProgramResponseDto> {
    return this.program.list(user, eventId)
  }

  @Post("terms/:termId/blocks")
  @ApiOperation({
    summary: "Add a block (day, time, name, place, description) to the program of a term",
  })
  @ApiResponse({ status: 201, type: CreatedProgramBlockDto })
  @ApiResponse({
    status: 400,
    description:
      "Missing name or invalid time, PROGRAM_END_BEFORE_START, PROGRAM_DAY_OUTSIDE_TERM or TERM_CANCELLED",
  })
  async create(
    @User() user: Identity,
    @Param("eventId") eventId: string,
    @Param("termId") termId: string,
    @Body() body: ProgramBlockRequestDto,
  ): Promise<CreatedProgramBlockDto> {
    return this.program.create(user, eventId, termId, body.toInput())
  }

  @Post("terms/:termId/copy")
  @HttpCode(200)
  @ApiOperation({
    summary: "Copy the program of another term of the event into this term (US-142)",
    description:
      "Day N of the source goes to day N of the target; blocks of days the target does not have are skipped. Overlapping blocks are copied and reported. Sends no e-mail.",
  })
  @ApiResponse({ status: 200, type: ProgramCopyResponseDto })
  @ApiResponse({
    status: 400,
    description: "Same term, a source without a program or a cancelled target term",
  })
  async copy(
    @User() user: Identity,
    @Param("eventId") eventId: string,
    @Param("termId") termId: string,
    @Body() body: ProgramCopyRequestDto,
  ): Promise<ProgramCopyResponseDto> {
    const plan = await this.program.copy(user, eventId, termId, body.sourceTermId, body.strategy)
    return {
      blocks: plan.blocks,
      copied: plan.blocks.length,
      skipped: plan.skipped,
      overlaps: plan.overlaps,
    }
  }

  @Post("terms/:termId/copy-day")
  @HttpCode(200)
  @ApiOperation({
    summary: "Copy the program of one day to another day of the same event",
    description: "The days may be in the same term. Overlapping blocks are copied and reported.",
  })
  @ApiResponse({ status: 200, type: ProgramCopyResponseDto })
  @ApiResponse({
    status: 400,
    description: "Invalid dates, same day of the same term, empty source day or cancelled term",
  })
  async copyDay(
    @User() user: Identity,
    @Param("eventId") eventId: string,
    @Param("termId") termId: string,
    @Body() { sourceTermId, strategy, sourceDate, targetDate }: ProgramDayCopyRequestDto,
  ): Promise<ProgramCopyResponseDto> {
    const plan = await this.program.copy(user, eventId, termId, sourceTermId, strategy, {
      sourceDate,
      targetDate,
    })
    return { ...plan, copied: plan.blocks.length }
  }

  @Put("blocks/:id")
  @HttpCode(204)
  @ApiOperation({ summary: "Edit a block of the program" })
  @ApiResponse({ status: 204 })
  @ApiResponse({ status: 400, description: "Same as adding a block" })
  async update(
    @User() user: Identity,
    @Param("eventId") eventId: string,
    @Param("id") id: string,
    @Body() body: ProgramBlockRequestDto,
  ): Promise<void> {
    await this.program.update(user, eventId, id, body.toInput())
  }

  @Delete("blocks/:id")
  @HttpCode(204)
  @ApiOperation({ summary: "Delete a block of the program" })
  @ApiResponse({ status: 204 })
  async remove(
    @User() user: Identity,
    @Param("eventId") eventId: string,
    @Param("id") id: string,
  ): Promise<void> {
    await this.program.remove(user, eventId, id)
  }
}
