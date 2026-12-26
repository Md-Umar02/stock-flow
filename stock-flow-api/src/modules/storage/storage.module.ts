import { Module } from '@nestjs/common';
import { ConfigModule } from '@nestjs/config';
import { LoggerModule } from '../../logger/logger.module';
import { PrismaModule } from '../prisma/prisma.module';
import { StorageService } from './storage.service';

@Module({
  imports: [ConfigModule, LoggerModule, PrismaModule],
  providers: [StorageService],
  exports: [StorageService],
})
export class StorageModule {}
