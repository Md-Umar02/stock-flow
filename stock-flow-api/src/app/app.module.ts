import { Module } from '@nestjs/common';
import { ConfigModule } from '@nestjs/config';
import { AppController } from './app.controller';
import { AppService } from './app.service';
import { PrismaModule } from 'src/modules/prisma/prisma.module';
import { CategoryModule } from 'src/modules/category/category.module';
import { UserManagementModule } from 'src/modules/user-management/user-management.module';
import { AuthModule } from 'src/modules/auth/auth.module';
import { TenantsModule } from 'src/modules/tenants/tenants.module';
import { LocationModule } from 'src/modules/locations/location.module';
import { HubLocationsModule } from 'src/modules/hub-locations/hub-locations.module';
import { StorageModule } from 'src/modules/storage/storage.module';
import { SupplierModule } from 'src/modules/supplier/supplier.module';
import { ProductModule } from 'src/modules/product/product.module';

@Module({
  imports: [
    ConfigModule.forRoot({ isGlobal: true }),
    PrismaModule,
    CategoryModule,
    UserManagementModule,
    AuthModule,
    TenantsModule,
    LocationModule,
    HubLocationsModule,
    StorageModule,
    SupplierModule,
    ProductModule,
  ],
  controllers: [AppController],
  providers: [AppService],
})
export class AppModule {}
