import { Module } from '@nestjs/common';
import { PrismaModule } from '../prisma/prisma.module';
import { TenantsModule } from '../tenants/tenants.module';
import { HubLocationsController } from './hub-locations.controller';
import { HubLocationsService } from './hub-locations.service';
import { HubTenantGuard } from './hub-tenant.guard';

@Module({
  imports: [PrismaModule, TenantsModule],
  controllers: [HubLocationsController],
  providers: [HubLocationsService, HubTenantGuard],
})
export class HubLocationsModule {}
