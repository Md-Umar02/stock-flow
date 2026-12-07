import { Module } from '@nestjs/common';
import { AppController } from './app.controller';
import { AppService } from './app.service';
import { PrismaModule } from 'src/modules/prisma/prisma.module';
import { CategoryModule } from 'src/modules/category/category.module';
import { UserManagementModule } from 'src/modules/user-management/user-management/user-management.module';

@Module({
  imports: [PrismaModule, CategoryModule, UserManagementModule],
  controllers: [AppController],
  providers: [AppService],
})
export class AppModule {}
