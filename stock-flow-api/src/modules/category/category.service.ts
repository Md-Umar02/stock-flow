import { Injectable, Logger } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { CommonResponseDTO } from '../common/common.dto';
import { PrismaService } from '../prisma/prisma.service';
import {
  CATEGORY_LOG_MESSAGES,
  CATEGORY_MESSAGES,
} from './category.constant';
import type {
  CreateCategoryDto,
  ListCategoriesDto,
  UpdateCategoryDto,
} from './category.dto';

function containsText(value: string): Prisma.StringFilter {
  return { contains: value.replace(/[\\%_]/g, '\\$&'), mode: 'insensitive' };
}

@Injectable()
export class CategoryService {
  private readonly logger = new Logger(CategoryService.name);

  constructor(private readonly prisma: PrismaService) {}

  private writeFailure(error: unknown, fallbackMessage: string): CommonResponseDTO {
    if (error instanceof Prisma.PrismaClientKnownRequestError) {
      if (error.code === 'P2002') {
        return { status: false, message: CATEGORY_MESSAGES.NAME_EXISTS };
      }
      if (error.code === 'P2025') {
        return { status: false, message: CATEGORY_MESSAGES.NOT_FOUND };
      }
    }
    return { status: false, message: fallbackMessage };
  }

  async create(userId: number, input: CreateCategoryDto): Promise<CommonResponseDTO> {
    try {
      const data = await this.prisma.category.create({
        data: {
          name: input.name,
          description: input.description,
          isActive: input.isActive ?? true,
          createdById: userId,
          updatedById: userId,
        },
      });
      return { status: true, message: CATEGORY_MESSAGES.CREATED, data };
    } catch (error: unknown) {
      this.logger.error(CATEGORY_LOG_MESSAGES.CREATE_ERROR, error instanceof Error ? error.stack : undefined);
      return this.writeFailure(error, CATEGORY_MESSAGES.CREATE_FAILED);
    }
  }

  async list(query: ListCategoriesDto): Promise<CommonResponseDTO> {
    try {
      const { page, pageSize, search, isActive, sortBy, sortDirection } = query;
      const where: Prisma.CategoryWhereInput = {
        ...(search && { name: containsText(search) }),
        ...(isActive !== undefined && { isActive }),
      };
      const orderBy: Prisma.CategoryOrderByWithRelationInput = {
        [sortBy]: sortDirection,
      };
      const [rows, total, active, inactive] = await this.prisma.$transaction(
        [
          this.prisma.category.findMany({
            where,
            orderBy: [orderBy, { id: 'asc' }],
            skip: (page - 1) * pageSize,
            take: pageSize,
          }),
          this.prisma.category.count({ where }),
          this.prisma.category.count({ where: { isActive: true } }),
          this.prisma.category.count({ where: { isActive: false } }),
        ],
        { isolationLevel: Prisma.TransactionIsolationLevel.RepeatableRead },
      );
      return {
        status: true,
        message: CATEGORY_MESSAGES.LISTED,
        data: {
          rows,
          total,
          page,
          pageSize,
          summary: { total: active + inactive, active, inactive },
        },
      };
    } catch (error: unknown) {
      this.logger.error(CATEGORY_LOG_MESSAGES.LIST_ERROR, error instanceof Error ? error.stack : undefined);
      return { status: false, message: CATEGORY_MESSAGES.LIST_FAILED };
    }
  }

  async dropdown(): Promise<CommonResponseDTO> {
    try {
      const data = await this.prisma.category.findMany({
        where: { isActive: true },
        select: { id: true, name: true },
        orderBy: [{ name: 'asc' }, { id: 'asc' }],
      });
      return { status: true, message: CATEGORY_MESSAGES.DROPDOWN, data };
    } catch (error: unknown) {
      this.logger.error(CATEGORY_LOG_MESSAGES.DROPDOWN_ERROR, error instanceof Error ? error.stack : undefined);
      return { status: false, message: CATEGORY_MESSAGES.DROPDOWN_FAILED };
    }
  }

  async get(id: number): Promise<CommonResponseDTO> {
    try {
      const data = await this.prisma.category.findUnique({
        where: { id },
        select: {
          id: true,
          name: true,
          description: true,
          isActive: true,
          createdById: true,
          updatedById: true,
          createdAt: true,
          updatedAt: true,
        },
      });
      if (!data) return { status: false, message: CATEGORY_MESSAGES.NOT_FOUND };
      return { status: true, message: CATEGORY_MESSAGES.RETRIEVED, data };
    } catch (error: unknown) {
      this.logger.error(CATEGORY_LOG_MESSAGES.GET_ERROR, error instanceof Error ? error.stack : undefined);
      return { status: false, message: CATEGORY_MESSAGES.GET_FAILED };
    }
  }

  async update(id: number, userId: number, input: UpdateCategoryDto): Promise<CommonResponseDTO> {
    if (!Object.keys(input).length) {
      return { status: false, message: CATEGORY_MESSAGES.EMPTY_UPDATE };
    }
    try {
      const data = await this.prisma.category.update({
        where: { id },
        data: { ...input, updatedById: userId },
        select: {
          id: true,
          name: true,
          description: true,
          isActive: true,
          createdById: true,
          updatedById: true,
          createdAt: true,
          updatedAt: true,
        },
      });
      return { status: true, message: CATEGORY_MESSAGES.UPDATED, data };
    } catch (error: unknown) {
      this.logger.error(CATEGORY_LOG_MESSAGES.UPDATE_ERROR, error instanceof Error ? error.stack : undefined);
      return this.writeFailure(error, CATEGORY_MESSAGES.UPDATE_FAILED);
    }
  }

  async status(id: number, userId: number, isActive: boolean): Promise<CommonResponseDTO> {
    return this.update(id, userId, { isActive });
  }
}
