import {
  HistoryEntryDto,
  HistoryPageDto,
} from "@/modules/applications/controllers/dto/application-history.dto"
import { ApplicationHistoryService } from "@/modules/applications/services/application-history.service"
import { Auth } from "@/shared/auth/decorators/auth.decorator"
import { User } from "@/shared/auth/decorators/user.decorator"
import { Identity } from "@/shared/auth/domain/identity"
import { parsePaging } from "@/shared/utils/parse-paging"
import { Controller, Get, Param, ParseIntPipe, Query } from "@nestjs/common"
import { ApiOperation, ApiQuery, ApiResponse, ApiTags } from "@nestjs/swagger"

@ApiTags("applications")
@Controller("organizer/applications/:applicationId/history")
@Auth("ORGANIZER")
export class ApplicationHistoryController {
  constructor(private readonly history: ApplicationHistoryService) {}

  @Get()
  @ApiOperation({
    summary: "History of changes of an application: time, author and change, newest first (US-53)",
  })
  @ApiQuery({ name: "page", required: false, type: Number, description: "Starts at 1." })
  @ApiQuery({
    name: "upTo",
    required: false,
    type: String,
    description: "Id of the newest entry of the first page; later entries are left out.",
  })
  @ApiResponse({ status: 200, type: HistoryPageDto })
  @ApiResponse({ status: 400, description: "`upTo` is not an entry of this history" })
  @ApiResponse({ status: 403, description: "Wrong account type or foreign application" })
  async get(
    @User() user: Identity,
    @Param("applicationId") applicationId: string,
    @Query("page", new ParseIntPipe({ optional: true })) page?: number,
    @Query("upTo") upTo?: string,
  ): Promise<HistoryPageDto> {
    const paging = parsePaging(page, upTo)
    const history = await this.history.get(user, applicationId, paging.page, paging.upTo)
    return {
      total: history.total,
      items: history.items.map((entry) => HistoryEntryDto.fromDomain(entry)),
    }
  }
}
