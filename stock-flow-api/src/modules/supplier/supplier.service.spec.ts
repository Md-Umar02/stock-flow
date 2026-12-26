import { Prisma } from '@prisma/client';
import { ApiLogger } from '../../logger/logger.service';
import { PrismaService } from '../prisma/prisma.service';
import { SUPPLIER_MESSAGES } from './supplier.constants';
import type { CreateSupplierDto } from './supplier.dto';
import { SupplierService } from './supplier.service';

describe('SupplierService', () => {
  const logger = {
    error: jest.fn(),
  } as unknown as ApiLogger;

  function createService() {
    const create = jest.fn<Promise<unknown>, [unknown]>();
    const count = jest.fn();
    const findMany = jest.fn();
    const findUnique = jest.fn();
    const update = jest.fn();
    const findCity = jest.fn();
    const transaction = jest.fn();
    const prisma = {
      suppliers: { create, count, findMany, findUnique, update },
      cities: { findFirst: findCity },
      $transaction: transaction,
    } as unknown as PrismaService;
    return {
      prisma,
      mocks: {
        create,
        count,
        findMany,
        findUnique,
        update,
        findCity,
        transaction,
      },
      service: new SupplierService(prisma, logger),
    };
  }

  beforeEach(() => {
    jest.clearAllMocks();
  });

  it('creates a supplier with authenticated audit and tenant identifiers', async () => {
    const { mocks, service } = createService();
    const createdSupplier = { id: 4, tenantId: 12, createdById: 9 };
    mocks.transaction.mockImplementation((callback: (tx: unknown) => unknown) =>
      Promise.resolve(
        callback({
          cities: { findFirst: jest.fn().mockResolvedValue({ id: 20 }) },
          suppliers: { create: mocks.create },
        }),
      ),
    );
    mocks.create.mockResolvedValue(createdSupplier);

    const input = {
      supplierCode: 'SUP-1',
      supplierName: 'Supplier One',
      phoneNumber: '919876543210',
      cityId: 20,
    } as CreateSupplierDto;
    const result = await service.create(12, 9, input);

    expect(result).toEqual({
      status: true,
      message: SUPPLIER_MESSAGES.CREATED,
      data: createdSupplier,
    });
    expect(mocks.create).toHaveBeenCalledTimes(1);
    expect(mocks.create.mock.calls[0]?.[0]).toMatchObject({
      data: { tenantId: 12, createdById: 9 },
    });
  });

  it('returns a conflict response when a tenant already uses the code', async () => {
    const { mocks, service } = createService();
    mocks.transaction.mockRejectedValue(
      new Prisma.PrismaClientKnownRequestError('Unique constraint failed', {
        code: 'P2002',
        clientVersion: '6.16.0',
      }),
    );

    const result = await service.create(12, 9, {
      supplierCode: 'SUP-1',
      supplierName: 'Supplier One',
      phoneNumber: '919876543210',
    });

    expect(result).toEqual({
      status: false,
      message: SUPPLIER_MESSAGES.CODE_EXISTS,
    });
  });

  it('rejects a city outside the active Indian location set', async () => {
    const { mocks, service } = createService();
    mocks.transaction.mockImplementation((callback: (tx: unknown) => unknown) =>
      Promise.resolve(
        callback({
          cities: { findFirst: jest.fn().mockResolvedValue(null) },
          suppliers: { create: jest.fn() },
        }),
      ),
    );

    const result = await service.create(12, 9, {
      supplierCode: 'SUP-1',
      supplierName: 'Supplier One',
      phoneNumber: '919876543210',
      cityId: 20,
    });

    expect(result).toEqual({
      status: false,
      message: SUPPLIER_MESSAGES.INVALID_CITY,
    });
  });

  it('returns only active suppliers scoped to the current tenant', async () => {
    const { mocks, service } = createService();
    const rows = [
      { id: 2, supplierCode: 'SUP-2', supplierName: 'Supplier Two' },
    ];
    mocks.findMany.mockResolvedValue(rows);

    const result = await service.dropdown(12);

    expect(result).toEqual({
      status: true,
      message: SUPPLIER_MESSAGES.DROPDOWN,
      data: rows,
    });
    expect(mocks.findMany).toHaveBeenCalledWith(
      expect.objectContaining({
        where: { tenantId: 12, isActive: true },
        select: { id: true, supplierCode: true, supplierName: true },
      }),
    );
  });

  it('scopes direct reads by both supplier and tenant identifiers', async () => {
    const { mocks, service } = createService();
    mocks.findUnique.mockResolvedValue(null);

    const result = await service.get(12, 44);

    expect(result).toEqual({
      status: false,
      message: SUPPLIER_MESSAGES.NOT_FOUND,
    });
    expect(mocks.findUnique).toHaveBeenCalledWith(
      expect.objectContaining({ where: { id: 44, tenantId: 12 } }),
    );
  });
});
