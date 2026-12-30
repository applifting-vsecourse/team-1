import { PrismaModule } from "@/core/prisma/prisma.module"
import { UnitOfWork } from "@/core/prisma/unit-of-work"
import { AuthModule } from "@/shared/auth/auth.module"
import { OrganizationAccessModule } from "@/shared/organization-access/organization-access.module"
import { RateLimitModule } from "@/shared/rate-limit/rate-limit.module"
import { Module } from "@nestjs/common"
import { InvitationsController } from "./controllers/invitations.controller"
import { OrganizersController } from "./controllers/organizers.controller"
import { OrganizersRepository } from "./repositories/organizers.repository"
import { InvitationDelivery } from "./services/invitation-delivery"
import { InvitationsService } from "./services/invitations.service"
import { OrganizersService } from "./services/organizers.service"

@Module({
  imports: [AuthModule, PrismaModule, OrganizationAccessModule, RateLimitModule],
  controllers: [OrganizersController, InvitationsController],
  providers: [
    OrganizersService,
    InvitationsService,
    InvitationDelivery,
    OrganizersRepository,
    UnitOfWork,
  ],
})
export class OrganizersModule {}
