import type { Locale } from "@/core/email/locale"
import { InviteOrganizerDto } from "@/modules/organizers/controllers/dto/organizers.request.dto"
import {
  OrganizersResponseDto,
  PendingInvitationDto,
} from "@/modules/organizers/controllers/dto/organizers.response.dto"
import { OrganizersService } from "@/modules/organizers/services/organizers.service"
import { Auth } from "@/shared/auth/decorators/auth.decorator"
import { User } from "@/shared/auth/decorators/user.decorator"
import { Identity } from "@/shared/auth/domain/identity"
import { RequestLocale } from "@/shared/i18n/request-locale"
import { RateLimitGuard } from "@/shared/rate-limit/rate-limit.guard"
import { APPLICANT_EMAIL_LIMIT, ORGANIZER_INVITATION_LIMITS } from "@/shared/rate-limit/rate-limits"
import {
  Body,
  Controller,
  Delete,
  Get,
  HttpCode,
  HttpStatus,
  Param,
  Post,
  UseGuards,
  UsePipes,
  ValidationPipe,
} from "@nestjs/common"
import { ApiOperation, ApiResponse, ApiTags } from "@nestjs/swagger"
import { SkipThrottle, Throttle } from "@nestjs/throttler"

@ApiTags("organizers")
@Controller("organizer/organizations/:organizationId")
@Auth("ORGANIZER")
@UsePipes(new ValidationPipe({ whitelist: true, forbidNonWhitelisted: true, transform: true }))
export class OrganizersController {
  constructor(private readonly organizers: OrganizersService) {}

  @Get("members")
  @ApiOperation({ summary: "Organizers with access and pending invitations" })
  @ApiResponse({ status: 200, type: OrganizersResponseDto })
  async list(
    @User() user: Identity,
    @Param("organizationId") organizationId: string,
  ): Promise<OrganizersResponseDto> {
    const { members, invitations } = await this.organizers.list(user, organizationId)
    return { members, invitations: invitations.map(({ id, email }) => ({ id, email })) }
  }

  @Post("invitations")
  @UseGuards(RateLimitGuard)
  @Throttle(ORGANIZER_INVITATION_LIMITS)
  @SkipThrottle({ [APPLICANT_EMAIL_LIMIT.name]: true })
  @ApiOperation({ summary: "Invite another organizer by e-mail" })
  @ApiResponse({ status: 201, type: PendingInvitationDto })
  @ApiResponse({ status: 429, description: "TOO_MANY_REQUESTS" })
  @ApiResponse({ status: 409, description: "EMAIL_ALREADY_REGISTERED, INVITATION_ALREADY_SENT" })
  @ApiResponse({ status: 502, description: "INVITATION_DELIVERY_FAILED" })
  async invite(
    @User() user: Identity,
    @Param("organizationId") organizationId: string,
    @Body() body: InviteOrganizerDto,
    @RequestLocale() locale: Locale,
  ): Promise<PendingInvitationDto> {
    const { id, email } = await this.organizers.invite(user, organizationId, body.email, locale)
    return { id, email }
  }

  @Delete("invitations/:invitationId")
  @HttpCode(HttpStatus.NO_CONTENT)
  @ApiOperation({ summary: "Cancel a pending invitation" })
  async cancel(
    @User() user: Identity,
    @Param("organizationId") organizationId: string,
    @Param("invitationId") invitationId: string,
  ): Promise<void> {
    await this.organizers.cancel(user, organizationId, invitationId)
  }

  @Delete("members/:userId")
  @HttpCode(HttpStatus.NO_CONTENT)
  @ApiOperation({ summary: "Remove another organizer's access" })
  @ApiResponse({ status: 409, description: "CANNOT_REMOVE_YOURSELF" })
  async remove(
    @User() user: Identity,
    @Param("organizationId") organizationId: string,
    @Param("userId") memberId: string,
  ): Promise<void> {
    await this.organizers.remove(user, organizationId, memberId)
  }
}
