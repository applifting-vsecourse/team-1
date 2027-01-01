import { EmailQueueModule } from "@/core/email/queue/email-queue.module"
import { PrismaModule } from "@/core/prisma/prisma.module"
import { EconomicsModule } from "@/modules/economics/economics.module"
import { HealthAccessModule } from "@/modules/health-access/health-access.module"
import { NotificationsModule } from "@/modules/notifications/notifications.module"
import { ParticipantsModule } from "@/modules/participants/participants.module"
import { AuthModule } from "@/shared/auth/auth.module"
import { OrganizationAccessModule } from "@/shared/organization-access/organization-access.module"
import { RateLimitModule } from "@/shared/rate-limit/rate-limit.module"
import { Module } from "@nestjs/common"
import { ApplicationHistoryController } from "./controllers/application-history.controller"
import { ApplicationsController } from "./controllers/applications.controller"
import { BulkConfirmationController } from "./controllers/bulk-confirmation.controller"
import { BulkDecisionController } from "./controllers/bulk-decision.controller"
import { BulkEvaluationController } from "./controllers/bulk-evaluation.controller"
import { CapacityController } from "./controllers/capacity.controller"
import {
  OrganizerChangeRequestController,
  ParticipantChangeRequestController,
  ParticipantChangeRequestNotificationsController,
  ParticipantHealthChangeRequestController,
} from "./controllers/change-request.controller"
import { ManualApplicationController } from "./controllers/manual-application.controller"
import { OrganizerTermChangeController } from "./controllers/organizer-term-change.controller"
import { ParticipantTermChangeController } from "./controllers/participant-term-change.controller"
import { PublicCatalogController } from "./controllers/public-catalog.controller"
import { PublicEventsController } from "./controllers/public-events.controller"
import { SubmissionStatusController } from "./controllers/submission-status.controller"
import { SubstituteProposalsController } from "./controllers/substitute-proposals.controller"
import { SubstitutesController } from "./controllers/substitutes.controller"
import { TermStatusController } from "./controllers/term-status.controller"
import { ApplicationArchiveRepository } from "./repositories/application-archive.repository"
import { ApplicationHistoryRepository } from "./repositories/application-history.repository"
import { ApplicationsRepository } from "./repositories/applications.repository"
import { BulkConfirmationRepository } from "./repositories/bulk-confirmation.repository"
import { BulkDecisionRepository } from "./repositories/bulk-decision.repository"
import { CapacityRepository } from "./repositories/capacity.repository"
import { ChangeRequestRepository } from "./repositories/change-request.repository"
import { EventSetupRepository } from "./repositories/event-setup.repository"
import { PublicCatalogRepository } from "./repositories/public-catalog.repository"
import { PublicEventsRepository } from "./repositories/public-events.repository"
import { RegistrationLaunchRepository } from "./repositories/registration-launch.repository"
import { SubmissionStatusRepository } from "./repositories/submission-status.repository"
import { SubstitutesRepository } from "./repositories/substitutes.repository"
import { TermStatusRepository } from "./repositories/term-status.repository"
import { ApplicationArchiveScheduler } from "./services/application-archive.scheduler"
import { ApplicationArchiveService } from "./services/application-archive.service"
import { ApplicationHistoryService } from "./services/application-history.service"
import { ApplicationsService } from "./services/applications.service"
import { BulkConfirmationService } from "./services/bulk-confirmation.service"
import { BulkDecisionService } from "./services/bulk-decision.service"
import { BulkEvaluationService } from "./services/bulk-evaluation.service"
import { CapacityService } from "./services/capacity.service"
import { ChangeRequestService } from "./services/change-request.service"
import { ContactEmailSyncService } from "./services/contact-email-sync.service"
import { EventSetupService } from "./services/event-setup.service"
import { PublicCatalogService } from "./services/public-catalog.service"
import { PublicEventsService } from "./services/public-events.service"
import { RegistrationLaunchScheduler } from "./services/registration-launch.scheduler"
import { RegistrationLaunchService } from "./services/registration-launch.service"
import { SubmissionStatusService } from "./services/submission-status.service"
import { SubstitutesService } from "./services/substitutes.service"
import { TermStatusService } from "./services/term-status.service"
import { WaitlistExpiryScheduler } from "./services/waitlist-expiry.scheduler"
import { WaitlistExpiryService } from "./services/waitlist-expiry.service"

@Module({
  imports: [
    PrismaModule,
    EmailQueueModule,
    NotificationsModule,
    ParticipantsModule,
    OrganizationAccessModule,
    AuthModule,
    RateLimitModule,
    HealthAccessModule,
    EconomicsModule,
  ],
  controllers: [
    PublicEventsController,
    PublicCatalogController,
    ApplicationsController,
    ApplicationHistoryController,
    ManualApplicationController,
    CapacityController,
    ParticipantChangeRequestController,
    ParticipantHealthChangeRequestController,
    ParticipantChangeRequestNotificationsController,
    OrganizerChangeRequestController,
    SubmissionStatusController,
    TermStatusController,
    ParticipantTermChangeController,
    OrganizerTermChangeController,
    BulkConfirmationController,
    BulkDecisionController,
    BulkEvaluationController,
    SubstitutesController,
    SubstituteProposalsController,
  ],
  providers: [
    ApplicationArchiveRepository,
    ApplicationArchiveService,
    ApplicationArchiveScheduler,
    CapacityRepository,
    ChangeRequestRepository,
    ChangeRequestService,
    CapacityService,
    RegistrationLaunchRepository,
    RegistrationLaunchService,
    RegistrationLaunchScheduler,
    PublicEventsService,
    PublicEventsRepository,
    PublicCatalogService,
    PublicCatalogRepository,
    ApplicationsService,
    ApplicationsRepository,
    ApplicationHistoryRepository,
    ApplicationHistoryService,
    ContactEmailSyncService,
    SubmissionStatusService,
    SubmissionStatusRepository,
    EventSetupRepository,
    EventSetupService,
    TermStatusRepository,
    TermStatusService,
    BulkConfirmationRepository,
    BulkConfirmationService,
    BulkDecisionRepository,
    BulkDecisionService,
    BulkEvaluationService,
    SubstitutesRepository,
    SubstitutesService,
    WaitlistExpiryService,
    WaitlistExpiryScheduler,
  ],
  exports: [TermStatusService, ChangeRequestService, EventSetupService, RegistrationLaunchService],
})
export class ApplicationsModule {}
