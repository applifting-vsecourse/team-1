import { EmailQueueModule } from "@/core/email/queue/email-queue.module"
import { PrismaModule } from "@/core/prisma/prisma.module"
import { NotificationsModule } from "@/modules/notifications/notifications.module"
import { AuthModule } from "@/shared/auth/auth.module"
import { OrganizationAccessModule } from "@/shared/organization-access/organization-access.module"
import { Module } from "@nestjs/common"
import { MyApplicationsController } from "./controllers/my-applications.controller"
import { OrganizerApplicationEditController } from "./controllers/organizer-application-edit.controller"
import { OrganizerParticipantDataController } from "./controllers/organizer-participant-data.controller"
import { ParticipantPasswordController } from "./controllers/participant-password.controller"
import { RoomWishesController } from "./controllers/room-wishes.controller"
import { StayController } from "./controllers/stay.controller"
import { ApplicationChangeEmailRepository } from "./repositories/application-change-email.repository"
import { ApplicationEditRepository } from "./repositories/application-edit.repository"
import { ArrangementsRepository } from "./repositories/arrangements.repository"
import { MyApplicationsRepository } from "./repositories/my-applications.repository"
import { ParticipantAccountsRepository } from "./repositories/participant-accounts.repository"
import { QueuedEmailRepository } from "./repositories/queued-email.repository"
import { RoomWishesRepository } from "./repositories/room-wishes.repository"
import { StayRepository } from "./repositories/stay.repository"
import { ApplicationConfirmationMailer } from "./services/application-confirmation-mailer.service"
import { ApplicationEditService } from "./services/application-edit.service"
import { MyApplicationsService } from "./services/my-applications.service"
import { ParticipantAccountsService } from "./services/participant-accounts.service"
import { ParticipantPasswordService } from "./services/participant-password.service"
import { QueuedEmailDispatcher } from "./services/queued-email.dispatcher"
import { RoomWishesService } from "./services/room-wishes.service"
import { StayService } from "./services/stay.service"

/** Imported by the applications module. */
@Module({
  imports: [
    AuthModule,
    PrismaModule,
    EmailQueueModule,
    NotificationsModule,
    OrganizationAccessModule,
  ],
  controllers: [
    ParticipantPasswordController,
    MyApplicationsController,
    OrganizerApplicationEditController,
    OrganizerParticipantDataController,
    RoomWishesController,
    StayController,
  ],
  providers: [
    ParticipantAccountsService,
    ParticipantPasswordService,
    MyApplicationsService,
    MyApplicationsRepository,
    ApplicationEditService,
    ApplicationEditRepository,
    ParticipantAccountsRepository,
    ApplicationConfirmationMailer,
    ApplicationChangeEmailRepository,
    QueuedEmailDispatcher,
    QueuedEmailRepository,
    RoomWishesService,
    RoomWishesRepository,
    StayService,
    StayRepository,
    ArrangementsRepository,
  ],
  exports: [
    ParticipantAccountsService,
    ApplicationConfirmationMailer,
    QueuedEmailDispatcher,
    StayService,
  ],
})
export class ParticipantsModule {}
