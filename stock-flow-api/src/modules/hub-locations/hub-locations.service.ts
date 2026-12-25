import {
  BadRequestException,
  ConflictException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { activeIndianCity } from '../locations/location.constant';
import { PrismaService } from '../prisma/prisma.service';
import { HubSortField } from './hub-locations.dto';
import type {
  CreateHubLocationDto,
  ListHubLocationsDto,
  UpdateHubLocationDto,
} from './hub-locations.dto';

const hubDetails = {
  city: {
    select: {
      id: true,
      name: true,
      state: {
        select: {
          id: true,
          name: true,
          country: { select: { id: true, name: true } },
        },
      },
    },
  },
} satisfies Prisma.HubLocationsInclude;

function containsText(value: string): Prisma.StringFilter {
  return { contains: value.replace(/[\\%_]/g, '\\$&'), mode: 'insensitive' };
}

function sortHubs({
  sortBy,
  sortDirection,
}: ListHubLocationsDto): Prisma.HubLocationsOrderByWithRelationInput {
  switch (sortBy) {
    case HubSortField.Country:
      return { city: { state: { country: { name: sortDirection } } } };
    case HubSortField.State:
      return { city: { state: { name: sortDirection } } };
    case HubSortField.City:
      return { city: { name: sortDirection } };
    default:
      return { [sortBy]: sortDirection };
  }
}

@Injectable()
export class HubLocationsService {
  constructor(private readonly prisma: PrismaService) {}

  private async validateCity(db: Prisma.TransactionClient, cityId: number) {
    const city = await db.cities.findFirst({
      where: { id: cityId, ...activeIndianCity },
      select: { id: true },
    });
    if (!city) throw new BadRequestException('Select an active city in India');
  }

  private handleWriteError(error: unknown): never {
    if (error instanceof Prisma.PrismaClientKnownRequestError) {
      if (error.code === 'P2002')
        throw new ConflictException('Hub code already exists in this company');
      if (error.code === 'P2025')
        throw new NotFoundException('Hub location not found');
    }
    throw error;
  }

  async create(tenantId: number, userId: number, input: CreateHubLocationDto) {
    try {
      const data = await this.prisma.$transaction(async (tx) => {
        await this.validateCity(tx, input.cityId);
        return tx.hubLocations.create({
          data: {
            ...input,
            tenantId,
            createdById: userId,
            updatedById: userId,
          },
          include: hubDetails,
        });
      });
      return {
        status: true,
        message: 'Hub location created successfully',
        data,
      };
    } catch (error) {
      this.handleWriteError(error);
    }
  }

  async list(tenantId: number, query: ListHubLocationsDto) {
    const { page, pageSize, name, code, cityId, stateId, isActive } = query;
    const where: Prisma.HubLocationsWhereInput = {
      tenantId,
      ...(name && { name: containsText(name) }),
      ...(code && { code: containsText(code) }),
      cityId,
      ...(stateId && { city: { stateId } }),
      isActive,
    };
    const [rows, total, active, inactive] = await this.prisma.$transaction(
      [
        this.prisma.hubLocations.findMany({
          where,
          include: hubDetails,
          orderBy: [sortHubs(query), { id: 'asc' }],
          skip: (page - 1) * pageSize,
          take: pageSize,
        }),
        this.prisma.hubLocations.count({ where }),
        this.prisma.hubLocations.count({ where: { tenantId, isActive: true } }),
        this.prisma.hubLocations.count({
          where: { tenantId, isActive: false },
        }),
      ],
      { isolationLevel: Prisma.TransactionIsolationLevel.RepeatableRead },
    );

    return {
      status: true,
      message: 'Hub locations retrieved successfully',
      data: {
        rows,
        total,
        page,
        pageSize,
        summary: { total: active + inactive, active, inactive },
      },
    };
  }

  async dropdown(tenantId: number) {
    const data = await this.prisma.hubLocations.findMany({
      where: { tenantId, isActive: true },
      select: { id: true, name: true, code: true },
      orderBy: [{ name: 'asc' }, { id: 'asc' }],
    });
    return {
      status: true,
      message: 'Active hub locations retrieved successfully',
      data,
    };
  }

  async get(tenantId: number, id: number) {
    const data = await this.prisma.hubLocations.findUnique({
      where: { id, tenantId },
      include: hubDetails,
    });
    if (!data) throw new NotFoundException('Hub location not found');
    return {
      status: true,
      message: 'Hub location retrieved successfully',
      data,
    };
  }

  async update(
    tenantId: number,
    id: number,
    userId: number,
    input: UpdateHubLocationDto,
  ) {
    if (Object.keys(input).length === 0) {
      throw new BadRequestException('Provide at least one hub field to update');
    }

    try {
      const data = await this.prisma.$transaction(async (tx) => {
        const where = { id, tenantId };
        if (input.cityId !== undefined || input.isActive === true) {
          const hub = await tx.hubLocations.findUnique({
            where,
            select: { cityId: true },
          });
          if (!hub) throw new NotFoundException('Hub location not found');
          await this.validateCity(tx, input.cityId ?? hub.cityId);
        }

        return tx.hubLocations.update({
          where,
          data: { ...input, updatedById: userId },
          include: hubDetails,
        });
      });
      return {
        status: true,
        message: 'Hub location updated successfully',
        data,
      };
    } catch (error) {
      this.handleWriteError(error);
    }
  }
}
