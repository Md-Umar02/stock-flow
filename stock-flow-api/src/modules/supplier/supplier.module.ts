import { Module } from '@nestjs/common';
import { ApiLogger } from '../../logger/logger.service';
import { PrismaModule } from '../prisma/prisma.module';
import { TenantsModule } from '../tenants/tenants.module';
import { SupplierController } from './supplier.controller';
import { SupplierService } from './supplier.service';
import { SupplierTenantGuard } from './supplier-tenant.guard';

@Module({
  imports: [PrismaModule, TenantsModule],
  controllers: [SupplierController],
  providers: [SupplierService, SupplierTenantGuard, ApiLogger],
})
export class SupplierModule {}
