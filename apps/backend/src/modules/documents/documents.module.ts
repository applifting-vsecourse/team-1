import { EmailQueueModule } from "@/core/email/queue/email-queue.module"
import { PrismaModule } from "@/core/prisma/prisma.module"
import { ParticipantsModule } from "@/modules/participants/participants.module"
import { AuthModule } from "@/shared/auth/auth.module"
import { EventModulesModule } from "@/shared/event-modules/event-modules.module"
import { OrganizationAccessModule } from "@/shared/organization-access/organization-access.module"
import { Module } from "@nestjs/common"
import { OrganizerApplicationDocumentsController } from "./controllers/organizer-application-documents.controller"
import { OrganizerDocumentsController } from "./controllers/organizer-documents.controller"
import { ParticipantDocumentsController } from "./controllers/participant-documents.controller"
import { DocumentsRepository } from "./repositories/documents.repository"
import { DocumentsService } from "./services/documents.service"

@Module({
  imports: [
    EventModulesModule,
    PrismaModule,
    EmailQueueModule,
    AuthModule,
    OrganizationAccessModule,
    ParticipantsModule,
  ],
  controllers: [
    OrganizerDocumentsController,
    OrganizerApplicationDocumentsController,
    ParticipantDocumentsController,
  ],
  providers: [DocumentsService, DocumentsRepository],
})
export class DocumentsModule {}
