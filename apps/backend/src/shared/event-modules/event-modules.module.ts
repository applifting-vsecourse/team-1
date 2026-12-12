import { PrismaModule } from "@/core/prisma/prisma.module"
import { EventModuleGuard } from "@/shared/event-modules/event-module.guard"
import { EventModulesRepository } from "@/shared/event-modules/event-modules.repository"
import { Module } from "@nestjs/common"

/** Import it in every module whose controllers use `@RequiresModule`. */
@Module({
  imports: [PrismaModule],
  providers: [EventModulesRepository, EventModuleGuard],
  exports: [EventModulesRepository, EventModuleGuard],
})
export class EventModulesModule {}
