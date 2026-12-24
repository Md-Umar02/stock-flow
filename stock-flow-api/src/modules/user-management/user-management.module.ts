import { Module } from '@nestjs/common';
import { PrismaModule } from 'src/modules/prisma/prisma.module';
import { UserManagementService } from './user-management.service';
import { UserManagementController } from './user-management.controller';
import { LoggerModule } from 'src/logger/logger.module';
import { EmailModule } from '../email/email.module';

@Module({
  imports: [PrismaModule, LoggerModule, EmailModule],
  providers: [UserManagementService],
  controllers: [UserManagementController],
})
export class UserManagementModule {}
