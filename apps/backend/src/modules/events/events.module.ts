import { PrismaModule } from "@/core/prisma/prisma.module"
import { ApplicationsModule } from "@/modules/applications/applications.module"
import { AdminEventBillingController } from "@/modules/events/controllers/admin-event-billing.controller"
import { AdminFeesController } from "@/modules/events/controllers/admin-fees.controller"
import { AdminOrganizationsController } from "@/modules/events/controllers/admin-organizations.controller"
import { EventFeeController } from "@/modules/events/controllers/event-fee.controller"
import { IndividualRequestsController } from "@/modules/events/controllers/individual-requests.controller"
import { LastOpenedEventController } from "@/modules/events/controllers/last-opened-event.controller"
import { OrganizationBillingController } from "@/modules/events/controllers/organization-billing.controller"
import { RoomAssignmentsController } from "@/modules/events/controllers/room-assignments.controller"
import { RoomWarningsController } from "@/modules/events/controllers/room-warnings.controller"
import { RoomsController } from "@/modules/events/controllers/rooms.controller"
import { AdminOrganizationsRepository } from "@/modules/events/repositories/admin-organizations.repository"
import { EventBillingRepository } from "@/modules/events/repositories/event-billing.repository"
import { EventFeesRepository } from "@/modules/events/repositories/event-fees.repository"
import { IndividualRequestsRepository } from "@/modules/events/repositories/individual-requests.repository"
import { LastOpenedEventRepository } from "@/modules/events/repositories/last-opened-event.repository"
import { RoomAssignmentsRepository } from "@/modules/events/repositories/room-assignments.repository"
import { RoomsRepository } from "@/modules/events/repositories/rooms.repository"
import { SectionNotificationsRepository } from "@/modules/events/repositories/section-notifications.repository"
import { AdminOrganizationsService } from "@/modules/events/services/admin-organizations.service"
import { EventBillingService } from "@/modules/events/services/event-billing.service"
import { EventFeesService } from "@/modules/events/services/event-fees.service"
import { EventInvoiceService } from "@/modules/events/services/event-invoice.service"
import { IndividualRequestsService } from "@/modules/events/services/individual-requests.service"
import { InvoicePdfService } from "@/modules/events/services/invoice-pdf.service"
import { LastOpenedEventService } from "@/modules/events/services/last-opened-event.service"
import { OrganizationBillingService } from "@/modules/events/services/organization-billing.service"
import { RoomAssignmentsService } from "@/modules/events/services/room-assignments.service"
import { RoomsService } from "@/modules/events/services/rooms.service"
import { MealsModule } from "@/modules/meals/meals.module"
import { NotificationsModule } from "@/modules/notifications/notifications.module"
import { ParticipantsModule } from "@/modules/participants/participants.module"
import { AuthModule } from "@/shared/auth/auth.module"
import { OrganizationAccessModule } from "@/shared/organization-access/organization-access.module"
import { Module } from "@nestjs/common"
import { OrganizerEventsController } from "./controllers/organizer-events.controller"
import { OrganizerTermsController } from "./controllers/organizer-terms.controller"
import { EventsRepository } from "./repositories/events.repository"
import { TermsRepository } from "./repositories/terms.repository"
import { EventsService } from "./services/events.service"
import { TermsService } from "./services/terms.service"

@Module({
  imports: [
    PrismaModule,
    OrganizationAccessModule,
    AuthModule,
    ApplicationsModule,
    MealsModule,
    ParticipantsModule,
    NotificationsModule,
  ],
  controllers: [
    RoomsController,
    RoomAssignmentsController,
    RoomWarningsController,
    IndividualRequestsController,
    OrganizerEventsController,
    OrganizerTermsController,
    LastOpenedEventController,
    EventFeeController,
    AdminFeesController,
    AdminOrganizationsController,
    AdminEventBillingController,
    OrganizationBillingController,
  ],
  providers: [
    RoomsRepository,
    RoomsService,
    RoomAssignmentsRepository,
    RoomAssignmentsService,
    IndividualRequestsRepository,
    IndividualRequestsService,
    EventsService,
    EventsRepository,
    SectionNotificationsRepository,
    TermsService,
    TermsRepository,
    LastOpenedEventService,
    LastOpenedEventRepository,
    EventFeesService,
    EventFeesRepository,
    AdminOrganizationsService,
    AdminOrganizationsRepository,
    EventBillingRepository,
    EventBillingService,
    EventInvoiceService,
    InvoicePdfService,
    OrganizationBillingService,
  ],
})
export class EventsModule {}
