import { Injectable } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { ApiLogger } from '../../logger/logger.service';
import { activeIndianCity } from '../locations/location.constant';
import { CommonResponseDTO } from '../common/common.dto';
import { PrismaService } from '../prisma/prisma.service';
import { SUPPLIER_LOG_MESSAGES, SUPPLIER_MESSAGES } from './supplier.constants';
import type { CreateSupplierDto, UpdateSupplierDto } from './supplier.dto';

const supplierDetailsSelect = {
  id: true,
  tenantId: true,
  supplierCode: true,
  supplierName: true,
  contactPerson: true,
  email: true,
  phoneNumber: true,
  gstNumber: true,
  cityId: true,
  address: true,
  postalCode: true,
  isActive: true,
  createdById: true,
  updatedById: true,
  createdAt: true,
  updatedAt: true,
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
} satisfies Prisma.SuppliersSelect;

@Injectable()
export class SupplierService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly logger: ApiLogger,
  ) {}

  private logFailure(message: string, error: unknown): void {
    this.logger.error(
      message,
      error instanceof Error ? error.stack : undefined,
    );
  }

  private writeFailure(
    error: unknown,
    fallbackMessage: string,
  ): CommonResponseDTO {
    if (error instanceof Prisma.PrismaClientKnownRequestError) {
      if (error.code === 'P2002') {
        return { status: false, message: SUPPLIER_MESSAGES.CODE_EXISTS };
      }
      if (error.code === 'P2025') {
        return { status: false, message: SUPPLIER_MESSAGES.NOT_FOUND };
      }
    }
    if (error instanceof InvalidSupplierCityError) {
      return { status: false, message: SUPPLIER_MESSAGES.INVALID_CITY };
    }
    if (error instanceof SupplierNotFoundError) {
      return { status: false, message: SUPPLIER_MESSAGES.NOT_FOUND };
    }
    return { status: false, message: fallbackMessage };
  }

  private async validateCity(
    db: Prisma.TransactionClient,
    cityId: number,
  ): Promise<boolean> {
    const city = await db.cities.findFirst({
      where: { id: cityId, ...activeIndianCity },
      select: { id: true },
    });
    return city !== null;
  }

  async create(
    tenantId: number,
    userId: number,
    input: CreateSupplierDto,
  ): Promise<CommonResponseDTO> {
    try {
      const data = await this.prisma.$transaction(async (tx) => {
        if (input.cityId !== undefined && input.cityId !== null) {
          if (!(await this.validateCity(tx, input.cityId))) {
            throw new InvalidSupplierCityError();
          }
        }
        return tx.suppliers.create({
          data: {
            supplierCode: input.supplierCode,
            supplierName: input.supplierName,
            contactPerson: input.contactPerson,
            email: input.email,
            phoneNumber: input.phoneNumber,
            gstNumber: input.gstNumber,
            cityId: input.cityId,
            address: input.address,
            postalCode: input.postalCode,
            tenantId,
            createdById: userId,
          },
          select: supplierDetailsSelect,
        });
      });
      return { status: true, message: SUPPLIER_MESSAGES.CREATED, data };
    } catch (error: unknown) {
      this.logFailure(SUPPLIER_LOG_MESSAGES.CREATE_ERROR, error);
      return this.writeFailure(error, SUPPLIER_MESSAGES.CREATE_FAILED);
    }
  }

  async list(tenantId: number): Promise<CommonResponseDTO> {
    try {
      const where: Prisma.SuppliersWhereInput = { tenantId };
      const [rows, total, active, inactive] = await this.prisma.$transaction(
        [
          this.prisma.suppliers.findMany({
            where,
            select: supplierDetailsSelect,
            orderBy: [{ supplierName: 'asc' }, { id: 'asc' }],
          }),
          this.prisma.suppliers.count({ where }),
          this.prisma.suppliers.count({ where: { tenantId, isActive: true } }),
          this.prisma.suppliers.count({ where: { tenantId, isActive: false } }),
        ],
        { isolationLevel: Prisma.TransactionIsolationLevel.RepeatableRead },
      );
      return {
        status: true,
        message: SUPPLIER_MESSAGES.LISTED,
        data: {
          rows,
          total,
          summary: { total: active + inactive, active, inactive },
        },
      };
    } catch (error: unknown) {
      this.logFailure(SUPPLIER_LOG_MESSAGES.LIST_ERROR, error);
      return { status: false, message: SUPPLIER_MESSAGES.LIST_FAILED };
    }
  }

  async dropdown(tenantId: number): Promise<CommonResponseDTO> {
    try {
      const data = await this.prisma.suppliers.findMany({
        where: { tenantId, isActive: true },
        select: { id: true, supplierCode: true, supplierName: true },
        orderBy: [{ supplierName: 'asc' }, { id: 'asc' }],
      });
      return { status: true, message: SUPPLIER_MESSAGES.DROPDOWN, data };
    } catch (error: unknown) {
      this.logFailure(SUPPLIER_LOG_MESSAGES.DROPDOWN_ERROR, error);
      return { status: false, message: SUPPLIER_MESSAGES.DROPDOWN_FAILED };
    }
  }

  async get(tenantId: number, id: number): Promise<CommonResponseDTO> {
    try {
      const data = await this.prisma.suppliers.findUnique({
        where: { id, tenantId },
        select: supplierDetailsSelect,
      });
      if (!data) {
        return { status: false, message: SUPPLIER_MESSAGES.NOT_FOUND };
      }
      return { status: true, message: SUPPLIER_MESSAGES.RETRIEVED, data };
    } catch (error: unknown) {
      this.logFailure(SUPPLIER_LOG_MESSAGES.GET_ERROR, error);
      return { status: false, message: SUPPLIER_MESSAGES.GET_FAILED };
    }
  }

  async update(
    tenantId: number,
    id: number,
    userId: number,
    input: UpdateSupplierDto,
  ): Promise<CommonResponseDTO> {
    if (!Object.keys(input).length) {
      return { status: false, message: SUPPLIER_MESSAGES.EMPTY_UPDATE };
    }
    try {
      const data = await this.prisma.$transaction(async (tx) => {
        if (input.cityId !== undefined && input.cityId !== null) {
          if (!(await this.validateCity(tx, input.cityId))) {
            throw new InvalidSupplierCityError();
          }
        }
        return tx.suppliers.update({
          where: { id, tenantId },
          data: { ...input, updatedById: userId },
          select: supplierDetailsSelect,
        });
      });
      return { status: true, message: SUPPLIER_MESSAGES.UPDATED, data };
    } catch (error: unknown) {
      this.logFailure(SUPPLIER_LOG_MESSAGES.UPDATE_ERROR, error);
      return this.writeFailure(error, SUPPLIER_MESSAGES.UPDATE_FAILED);
    }
  }

  async updateStatus(
    tenantId: number,
    id: number,
    userId: number,
    isActive: boolean,
  ): Promise<CommonResponseDTO> {
    try {
      const data = await this.prisma.$transaction(async (tx) => {
        if (isActive) {
          const supplier = await tx.suppliers.findUnique({
            where: { id, tenantId },
            select: { cityId: true },
          });
          if (!supplier) throw new SupplierNotFoundError();
          if (
            supplier.cityId !== null &&
            !(await this.validateCity(tx, supplier.cityId))
          ) {
            throw new InvalidSupplierCityError();
          }
        }
        return tx.suppliers.update({
          where: { id, tenantId },
          data: { isActive, updatedById: userId },
          select: supplierDetailsSelect,
        });
      });
      return { status: true, message: SUPPLIER_MESSAGES.STATUS_UPDATED, data };
    } catch (error: unknown) {
      this.logFailure(SUPPLIER_LOG_MESSAGES.STATUS_UPDATE_ERROR, error);
      return this.writeFailure(error, SUPPLIER_MESSAGES.STATUS_UPDATE_FAILED);
    }
  }
}

class InvalidSupplierCityError extends Error {}

class SupplierNotFoundError extends Error {}
