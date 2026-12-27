import { Module } from '@nestjs/common';
import { ApiLogger } from '../../logger/logger.service';
import { PrismaModule } from '../prisma/prisma.module';
import { StorageModule } from '../storage/storage.module';
import { SupplierTenantGuard } from '../supplier/supplier-tenant.guard';
import { TenantsModule } from '../tenants/tenants.module';
import { ProductController } from './product.controller';
import { ProductService } from './product.service';

@Module({
  imports: [PrismaModule, StorageModule, TenantsModule],
  controllers: [ProductController],
  providers: [ProductService, SupplierTenantGuard, ApiLogger],
})
export class ProductModule {}
