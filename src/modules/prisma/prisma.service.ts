import { Injectable } from '@nestjs/common';
import { PrismaPg } from '@prisma/adapter-pg';
import { PrismaClient } from '@prisma/client';

@Injectable()
export class PrismaService extends PrismaClient {
  constructor() {
    const connectionString = process.env.DATABASE_URL;
    if (!connectionString) {
      throw new Error('DATABASE_URL environment variable is required');
    }

    const schema =
      new URL(connectionString).searchParams.get('schema') ?? 'stock_flow';
    super({ adapter: new PrismaPg({ connectionString }, { schema }) });
  }
}
