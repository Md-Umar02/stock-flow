import { Module } from '@nestjs/common';
import { AppController } from './app.controller';
import { AppService } from './app.service';
import { PrismaModule } from 'src/modules/prisma/prisma.module';
import { CategoryModule } from 'src/modules/category/category.module';
import { UserManagementModule } from 'src/modules/user-management/user-management.module';
import { AuthModule } from 'src/modules/auth/auth.module';
import { TenantsModule } from 'src/modules/tenants/tenants.module';
import { LocationModule } from 'src/modules/locations/location.module';
import { HubLocationsModule } from 'src/modules/hub-locations/hub-locations.module';

@Module({
  imports: [
    PrismaModule,
    CategoryModule,
    UserManagementModule,
    AuthModule,
    TenantsModule,
    LocationModule,
    HubLocationsModule,
  ],
  controllers: [AppController],
  providers: [AppService],
})
export class AppModule {}
