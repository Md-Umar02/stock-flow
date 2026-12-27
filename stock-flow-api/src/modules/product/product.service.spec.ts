import { plainToInstance } from 'class-transformer';
import { validate } from 'class-validator';
import { Reflector } from '@nestjs/core';
import {
  Prisma,
  ProductApprovalAction,
  ProductReturnability,
  StockMovementType,
  StockReferenceType,
} from '@prisma/client';
import { ApiLogger } from '../../logger/logger.service';
import { COMMON_ROLES } from '../common/common.constants';
import { PrismaService } from '../prisma/prisma.service';
import { StorageService } from '../storage/storage.service';
import { ProductController } from './product.controller';
import {
  PRODUCT_MESSAGES,
  PRODUCT_SKU_MAX_ATTEMPTS,
} from './product.constants';
import {
  CreateProductDto,
  ProductListQueryDto,
  type CreateProductInput,
} from './product.dto';
import { ProductService } from './product.service';

const validInput: CreateProductInput = {
  productName: 'Product One',
  description: 'First product',
  categoryId: 2,
  costPrice: 125.5,
  sellingPrice: 159,
  returnability: ProductReturnability.RETURNABLE,
  hubLocationId: 3,
  openingStock: 25,
  reorderLevel: 5,
  suppliers: [
    {
      supplierId: 6,
      purchasePrice: 120.5,
      supplierSku: 'SUP-ITEM-1',
      leadTimeDays: 4,
      isPreferred: true,
    },
    { supplierId: 7, purchasePrice: 123 },
  ],
};

function isUnknownArray(value: unknown): value is unknown[] {
  return Array.isArray(value);
}

describe('ProductService', () => {
  function createService() {
    const findCategory = jest.fn<Promise<unknown>, [unknown]>();
    const findHub = jest.fn<Promise<unknown>, [unknown]>();
    const findSuppliers = jest.fn<Promise<unknown>, [unknown]>();
    const findPendingStatus = jest.fn<Promise<unknown>, [unknown]>();
    const createProduct = jest.fn<Promise<unknown>, [unknown]>();
    const findProducts = jest.fn<Promise<unknown>, [unknown]>();
    const findProduct = jest.fn<Promise<unknown>, [unknown]>();
    const updateProduct = jest.fn<Promise<unknown>, [unknown]>();
    const createSuppliers = jest.fn<Promise<unknown>, [unknown]>();
    const findProductSuppliers = jest.fn<Promise<unknown>, [unknown]>();
    const createApprovalHistory = jest.fn<Promise<unknown>, [unknown]>();
    const createInventory = jest.fn<Promise<unknown>, [unknown]>();
    const createStockHistory = jest.fn<Promise<unknown>, [unknown]>();
    const findActiveProductSupplier = jest.fn<Promise<unknown>, [unknown]>();
    const transaction = jest.fn<Promise<unknown>, [unknown]>();
    const prismaClient = {
      category: { findFirst: findCategory },
      hubLocations: { findFirst: findHub },
      suppliers: { findMany: findSuppliers },
      productApprovalStatus: { findUnique: findPendingStatus },
      products: {
        create: createProduct,
        findMany: findProducts,
        findFirst: findProduct,
        updateMany: updateProduct,
      },
      productSuppliers: {
        createMany: createSuppliers,
        findMany: findProductSuppliers,
        findFirst: findActiveProductSupplier,
      },
      productApprovalHistory: { create: createApprovalHistory },
      inventory: { create: createInventory },
      stockHistory: { create: createStockHistory },
    };
    transaction.mockImplementation((callback: unknown) => {
      if (typeof callback !== 'function') {
        return Promise.reject(new Error('Expected interactive transaction'));
      }
      const run = callback as (
        tx: Prisma.TransactionClient,
      ) => Promise<unknown>;
      return run(prismaClient as unknown as Prisma.TransactionClient);
    });

    const prisma = prismaClient as unknown as PrismaService;
    prisma.$transaction =
      transaction as unknown as PrismaService['$transaction'];
    const uploadImage = jest.fn<Promise<unknown>, [unknown]>();
    const cleanupImage = jest
      .fn<Promise<boolean>, [number, number]>()
      .mockResolvedValue(true);
    const getFileSignedUrls = jest
      .fn<Promise<Map<number, string | null>>, [number[], number, number]>()
      .mockResolvedValue(new Map());
    const storage = {
      uploadImage,
      cleanupUnattachedProductImage: cleanupImage,
      getFileSignedUrls,
    } as unknown as StorageService;
    const loggerError = jest.fn();
    const logger = { error: loggerError } as unknown as ApiLogger;
    const service = new ProductService(prisma, storage, logger);

    findCategory.mockResolvedValue({ id: 2 });
    findHub.mockResolvedValue({ id: 3 });
    findSuppliers.mockResolvedValue([{ id: 6 }, { id: 7 }]);
    findPendingStatus.mockImplementation((input: unknown) => {
      let titleKey = 'PENDING';
      if (
        typeof input === 'object' &&
        input !== null &&
        'where' in input &&
        typeof input.where === 'object' &&
        input.where !== null &&
        'titleKey' in input.where &&
        typeof input.where.titleKey === 'string'
      ) {
        titleKey = input.where.titleKey;
      }
      const statusIds: Record<string, number> = {
        PENDING: 10,
        APPROVED: 11,
        REJECTED: 12,
      };
      const displayNames: Record<string, string> = {
        PENDING: 'Pending',
        APPROVED: 'Approved',
        REJECTED: 'Rejected',
      };
      return Promise.resolve({
        id: statusIds[titleKey],
        titleKey,
        displayName: displayNames[titleKey],
      });
    });
    findProduct.mockResolvedValue({
      id: 20,
      tenantId: 12,
      sku: 'PRD-ABCDEF123456',
      statusId: 10,
      isActive: true,
      categoryId: 2,
      requestedHubLocationId: 3,
      requestedOpeningStock: validInput.openingStock,
      requestedReorderLevel: validInput.reorderLevel,
    });
    updateProduct.mockResolvedValue({ count: 1 });
    findActiveProductSupplier.mockResolvedValue({ id: 44 });
    createInventory.mockResolvedValue({
      id: 60,
      tenantId: 12,
      productId: 20,
      hubLocationId: 3,
      quantity: validInput.openingStock,
      reorderLevel: validInput.reorderLevel,
      createdAt: new Date('2026-12-27T10:00:00.000Z'),
      updatedAt: new Date('2026-12-27T10:00:00.000Z'),
    });
    createStockHistory.mockResolvedValue({ id: 70 });
    createProduct.mockResolvedValue({
      id: 20,
      sku: 'PRD-ABCDEF123456',
      productName: validInput.productName,
      description: validInput.description,
      costPrice: new Prisma.Decimal(validInput.costPrice),
      sellingPrice: new Prisma.Decimal(validInput.sellingPrice),
      returnability: ProductReturnability.RETURNABLE,
      imageId: null,
      requestedHubLocationId: validInput.hubLocationId,
      requestedOpeningStock: validInput.openingStock,
      requestedReorderLevel: validInput.reorderLevel,
      isActive: true,
      createdAt: new Date(),
      updatedAt: new Date(),
      status: { id: 10, titleKey: 'PENDING', displayName: 'Pending' },
    });
    createSuppliers.mockResolvedValue({ count: 2 });
    findProductSuppliers.mockResolvedValue([
      {
        id: 30,
        supplierId: 6,
        purchasePrice: new Prisma.Decimal(120.5),
        supplierSku: 'SUP-ITEM-1',
        leadTimeDays: 4,
        isPreferred: true,
        isActive: true,
      },
      {
        id: 31,
        supplierId: 7,
        purchasePrice: new Prisma.Decimal(123),
        supplierSku: null,
        leadTimeDays: null,
        isPreferred: false,
        isActive: true,
      },
    ]);
    createApprovalHistory.mockResolvedValue({
      id: 50,
      createdAt: new Date('2026-12-27T10:01:00.000Z'),
    });

    return {
      service,
      prismaClient,
      mocks: {
        findCategory,
        findHub,
        findSuppliers,
        findPendingStatus,
        createProduct,
        findProducts,
        findProduct,
        updateProduct,
        createSuppliers,
        findProductSuppliers,
        createApprovalHistory,
        createInventory,
        createStockHistory,
        findActiveProductSupplier,
        transaction,
        uploadImage,
        cleanupImage,
        getFileSignedUrls,
        loggerError,
      },
    };
  }

  beforeEach(() => {
    jest.clearAllMocks();
  });

  it('creates a pending product, supplier mappings, and submitted history without inventory', async () => {
    const { service, mocks } = createService();

    const result = await service.create(12, 9, validInput);

    expect(result.status).toBe(true);
    expect(result.message).toBe(PRODUCT_MESSAGES.CREATED);
    const resultData: unknown = result.data;
    expect(resultData).toMatchObject({ status: { titleKey: 'PENDING' } });
    const createdSku =
      typeof resultData === 'object' &&
      resultData !== null &&
      'sku' in resultData
        ? resultData.sku
        : undefined;
    expect(createdSku).toEqual(expect.stringMatching(/^PRD-[0-9A-F]{12}$/));
    expect(resultData).toMatchObject({
      requestedOpeningStock: 25,
      requestedReorderLevel: 5,
    });
    const supplierData: unknown[] =
      typeof resultData === 'object' &&
      resultData !== null &&
      'suppliers' in resultData &&
      isUnknownArray(resultData.suppliers)
        ? resultData.suppliers
        : [];
    expect(supplierData).toHaveLength(2);
    expect(supplierData[0]).toMatchObject({
      supplierId: 6,
      isPreferred: true,
    });
    expect(supplierData[1]).toMatchObject({
      supplierId: 7,
      isPreferred: false,
    });
    expect(mocks.findPendingStatus).toHaveBeenCalledWith({
      where: { titleKey: 'PENDING' },
      select: { id: true },
    });
    expect(mocks.createProduct.mock.calls[0]?.[0]).toMatchObject({
      data: {
        tenantId: 12,
        createdById: 9,
        statusId: 10,
        imageId: undefined,
      },
    });
    expect(mocks.createSuppliers.mock.calls[0]?.[0]).toMatchObject({
      data: [
        { tenantId: 12, productId: 20, supplierId: 6, isPreferred: true },
        { tenantId: 12, productId: 20, supplierId: 7, isPreferred: false },
      ],
    });
    expect(mocks.createApprovalHistory.mock.calls[0]?.[0]).toMatchObject({
      data: {
        tenantId: 12,
        productId: 20,
        fromStatusId: null,
        toStatusId: 10,
        actionType: ProductApprovalAction.SUBMITTED,
        actedById: 9,
      },
    });
    expect(mocks.createInventory).not.toHaveBeenCalled();
  });

  it('uploads an optional image and stores its FileUploads ID', async () => {
    const { service, mocks } = createService();
    mocks.uploadImage.mockResolvedValue({
      status: true,
      data: { id: 77, tenantId: 12 },
    });
    const image = {
      buffer: Buffer.from('image'),
      originalname: 'item.png',
    } as Express.Multer.File;

    const result = await service.create(12, 9, validInput, image);

    expect(result.status).toBe(true);
    expect(mocks.uploadImage).toHaveBeenCalledWith({
      buffer: image.buffer,
      originalFileName: image.originalname,
      tenantId: 12,
      uploadedById: 9,
    });
    expect(mocks.createProduct.mock.calls[0]?.[0]).toMatchObject({
      data: { imageId: 77 },
    });
    expect(mocks.cleanupImage).not.toHaveBeenCalled();
  });

  it('rejects duplicate supplier selections before upload or writes', async () => {
    const { service, mocks } = createService();
    const input = {
      ...validInput,
      suppliers: [validInput.suppliers[0], validInput.suppliers[0]],
    };

    const result = await service.create(12, 9, input);

    expect(result).toEqual({
      status: false,
      message: PRODUCT_MESSAGES.DUPLICATE_SUPPLIERS,
    });
    expect(mocks.transaction).not.toHaveBeenCalled();
    expect(mocks.createProduct).not.toHaveBeenCalled();
  });

  it('rejects more than one preferred supplier', async () => {
    const { service, mocks } = createService();
    const input = {
      ...validInput,
      suppliers: validInput.suppliers.map((supplier) => ({
        ...supplier,
        isPreferred: true,
      })),
    };

    const result = await service.create(12, 9, input);

    expect(result).toEqual({
      status: false,
      message: PRODUCT_MESSAGES.TOO_MANY_PREFERRED_SUPPLIERS,
    });
    expect(mocks.transaction).not.toHaveBeenCalled();
  });

  it('rejects an inactive category, hub, or selected supplier', async () => {
    const categoryContext = createService();
    categoryContext.mocks.findCategory.mockResolvedValue(null);
    await expect(
      categoryContext.service.create(12, 9, validInput),
    ).resolves.toEqual({
      status: false,
      message: PRODUCT_MESSAGES.INVALID_CATEGORY,
    });

    const hubContext = createService();
    hubContext.mocks.findHub.mockResolvedValue(null);
    await expect(hubContext.service.create(12, 9, validInput)).resolves.toEqual(
      {
        status: false,
        message: PRODUCT_MESSAGES.INVALID_HUB,
      },
    );

    const supplierContext = createService();
    supplierContext.mocks.findSuppliers.mockResolvedValue([{ id: 6 }]);
    await expect(
      supplierContext.service.create(12, 9, validInput),
    ).resolves.toEqual({
      status: false,
      message: PRODUCT_MESSAGES.INVALID_SUPPLIERS,
    });
  });

  it('retries only tenant SKU unique collisions and stops at the configured bound', async () => {
    const { service, mocks } = createService();
    const collision = new Prisma.PrismaClientKnownRequestError(
      'Unique constraint failed',
      {
        code: 'P2002',
        clientVersion: '6.16.0',
        meta: { target: ['tenantid', 'sku'] },
      },
    );
    mocks.createProduct.mockRejectedValue(collision);

    const result = await service.create(12, 9, validInput);

    expect(result).toEqual({
      status: false,
      message: PRODUCT_MESSAGES.SKU_GENERATION_FAILED,
    });
    expect(mocks.createProduct).toHaveBeenCalledTimes(PRODUCT_SKU_MAX_ATTEMPTS);
    expect(mocks.transaction).toHaveBeenCalledTimes(PRODUCT_SKU_MAX_ATTEMPTS);
  });

  it('does not retry unrelated unique constraint failures', async () => {
    const { service, mocks } = createService();
    const collision = new Prisma.PrismaClientKnownRequestError(
      'Unique constraint failed',
      {
        code: 'P2002',
        clientVersion: '6.16.0',
        meta: { target: ['tenantid', 'productid', 'supplierid'] },
      },
    );
    mocks.createProduct.mockRejectedValue(collision);

    const result = await service.create(12, 9, validInput);

    expect(result).toEqual({
      status: false,
      message: PRODUCT_MESSAGES.INVALID_PRODUCT_DETAILS,
    });
    expect(mocks.createProduct).toHaveBeenCalledTimes(1);
    expect(mocks.transaction).toHaveBeenCalledTimes(1);
  });

  it('rolls back the transaction and compensates an uploaded image after a history failure', async () => {
    const { service, mocks } = createService();
    mocks.uploadImage.mockResolvedValue({
      status: true,
      data: { id: 77, tenantId: 12 },
    });
    mocks.createApprovalHistory.mockRejectedValue(
      new Error('database write failed'),
    );

    const result = await service.create(12, 9, validInput, {
      buffer: Buffer.from('image'),
      originalname: 'item.png',
    } as Express.Multer.File);

    expect(result).toEqual({
      status: false,
      message: PRODUCT_MESSAGES.CREATE_FAILED,
    });
    expect(mocks.cleanupImage).toHaveBeenCalledWith(77, 12);
    expect(mocks.loggerError).toHaveBeenCalledTimes(1);
    expect(mocks.createProduct).toHaveBeenCalledTimes(1);
  });

  it('logs a compensation failure while returning the product failure response', async () => {
    const { service, mocks } = createService();
    mocks.uploadImage.mockResolvedValue({
      status: true,
      data: { id: 77, tenantId: 12 },
    });
    mocks.createApprovalHistory.mockRejectedValue(new Error('write failed'));
    mocks.cleanupImage.mockResolvedValue(false);

    const result = await service.create(12, 9, validInput, {
      buffer: Buffer.from('image'),
      originalname: 'item.png',
    } as Express.Multer.File);

    expect(result.status).toBe(false);
    expect(mocks.loggerError).toHaveBeenCalledTimes(2);
  });

  it('transforms multipart numbers and rejects invalid prices and stock quantities', async () => {
    const valid = plainToInstance(CreateProductDto, {
      productName: ' Product One ',
      categoryId: '2',
      costPrice: '120.50',
      sellingPrice: '159',
      returnability: ProductReturnability.RETURNABLE,
      hubLocationId: '3',
      openingStock: '25',
      reorderLevel: '5',
      suppliers: '[{"supplierId":6,"purchasePrice":120.5,"isPreferred":true}]',
    });
    expect(await validate(valid)).toHaveLength(0);
    expect(valid.productName).toBe('Product One');
    expect(valid.categoryId).toBe(2);
    expect(valid.openingStock).toBe(25);

    const invalid = plainToInstance(CreateProductDto, {
      productName: 'Product One',
      categoryId: '2',
      costPrice: '1.234',
      sellingPrice: '-1',
      returnability: ProductReturnability.RETURNABLE,
      hubLocationId: '3',
      openingStock: '-1',
      reorderLevel: '1.5',
      suppliers: 'not json',
    });
    expect((await validate(invalid)).length).toBeGreaterThan(0);
  });

  it('restricts the create route to STAFF', () => {
    const reflector = new Reflector();
    const metadataKey = 'stockflow:required-role';
    const handler = Object.getOwnPropertyDescriptor(
      ProductController.prototype,
      'create',
    )?.value as (...args: never[]) => unknown;

    expect(
      reflector.getAllAndOverride<string[]>(metadataKey, [
        handler,
        ProductController,
      ]),
    ).toEqual([COMMON_ROLES.STAFF]);
  });

  it('allows all authorized roles to use the listing route', () => {
    const reflector = new Reflector();
    const handler = Object.getOwnPropertyDescriptor(
      ProductController.prototype,
      'list',
    )?.value as (...args: never[]) => unknown;

    expect(
      reflector.getAllAndOverride<string[]>('stockflow:required-role', [
        handler,
        ProductController,
      ]),
    ).toEqual([COMMON_ROLES.ADMIN, COMMON_ROLES.MANAGER, COMMON_ROLES.STAFF]);
  });

  it('returns an empty successful list and scopes the query by tenant', async () => {
    const { service, mocks } = createService();
    mocks.findProducts.mockResolvedValue([]);

    const result = await service.list(12, 9, new ProductListQueryDto());

    expect(result).toEqual({
      status: true,
      message: PRODUCT_MESSAGES.LISTED,
      data: [],
    });
    expect(mocks.findProducts).toHaveBeenCalledWith(
      expect.objectContaining({
        where: { tenantId: 12, AND: [] },
        orderBy: [{ createdAt: 'desc' }, { id: 'desc' }],
      }),
    );
  });

  it('combines trimmed search and supplied filters with AND semantics', async () => {
    const { service, mocks } = createService();
    mocks.findProducts.mockResolvedValue([]);
    const query = plainToInstance(ProductListQueryDto, {
      search: '  Widget  ',
      categoryId: '2',
      statusId: '10',
      hubLocationId: '3',
      supplierId: '6',
      isActive: 'false',
    });

    await service.list(12, 9, query);

    const where = mocks.findProducts.mock.calls[0]?.[0] as {
      where: Prisma.ProductsWhereInput;
    };
    expect(where.where).toMatchObject({
      tenantId: 12,
      AND: [
        {
          OR: [
            { productName: { contains: 'Widget', mode: 'insensitive' } },
            { sku: { contains: 'Widget', mode: 'insensitive' } },
          ],
        },
        { categoryId: 2 },
        { statusId: 10 },
        { isActive: false },
        { suppliers: { some: { tenantId: 12, supplierId: 6 } } },
        {
          OR: [
            {
              status: { titleKey: 'APPROVED' },
              inventory: { some: { tenantId: 12, hubLocationId: 3 } },
            },
            {
              status: { titleKey: { in: ['PENDING', 'REJECTED'] } },
              requestedHubLocationId: 3,
            },
          ],
        },
      ],
    });
    expect(query.search).toBe('Widget');
  });

  it('aggregates approved multi-hub stock and preserves decimal strings', async () => {
    const { service, mocks } = createService();
    const createdAt = new Date('2026-01-01T00:00:00Z');
    mocks.findProducts.mockResolvedValue([
      {
        id: 20,
        sku: 'PRD-ABCDEF123456',
        productName: 'Product One',
        description: null,
        categoryId: 2,
        category: { id: 2, name: 'Tools' },
        costPrice: new Prisma.Decimal('12.30'),
        sellingPrice: new Prisma.Decimal('15.00'),
        returnability: ProductReturnability.RETURNABLE,
        statusId: 11,
        status: { titleKey: 'APPROVED', displayName: 'Approved' },
        isActive: true,
        createdById: 9,
        createdByMembership: { user: { id: 9, name: 'A Staff Member' } },
        createdAt,
        updatedAt: createdAt,
        requestedHubLocationId: 3,
        requestedHubLocation: { id: 3, name: 'Central' },
        requestedOpeningStock: 8,
        requestedReorderLevel: 2,
        imageId: 77,
        inventory: [
          {
            hubLocationId: 3,
            hubLocation: { id: 3, name: 'Central' },
            quantity: 3,
            reorderLevel: 3,
          },
          {
            hubLocationId: 4,
            hubLocation: { id: 4, name: 'North' },
            quantity: 6,
            reorderLevel: 2,
          },
        ],
        suppliers: [
          {
            supplierId: 6,
            purchasePrice: new Prisma.Decimal('10.20'),
            supplierSku: null,
            leadTimeDays: null,
            isPreferred: true,
            isActive: true,
            supplier: {
              supplierCode: 'SUP-6',
              supplierName: 'Supplier Six',
              isActive: false,
            },
          },
        ],
      },
    ]);
    mocks.getFileSignedUrls.mockResolvedValue(
      new Map([[77, 'https://storage.example/signed']]),
    );

    const result = await service.list(12, 9, new ProductListQueryDto());

    expect(result.status).toBe(true);
    expect(result.data).toMatchObject([
      {
        currentStock: 9,
        hasLowStock: true,
        costPrice: '12.30',
        sellingPrice: '15.00',
        imageUrl: 'https://storage.example/signed',
        inventory: [
          { quantity: 3, reorderLevel: 3, isLowStock: true },
          { quantity: 6, reorderLevel: 2, isLowStock: false },
        ],
        suppliers: [{ purchasePrice: '10.20', supplierIsActive: false }],
      },
    ]);
    expect(mocks.getFileSignedUrls).toHaveBeenCalledWith([77], 12, 9);
  });

  it.each(['PENDING', 'REJECTED'])(
    '%s products never expose requested stock as available',
    async (titleKey) => {
      const { service, mocks } = createService();
      mocks.findProducts.mockResolvedValue([
        {
          id: 20,
          sku: 'PRD-ABCDEF123456',
          productName: 'Product One',
          description: null,
          categoryId: 2,
          category: { id: 2, name: 'Tools' },
          costPrice: new Prisma.Decimal('12.30'),
          sellingPrice: new Prisma.Decimal('15.00'),
          returnability: ProductReturnability.RETURNABLE,
          statusId: 10,
          status: { titleKey, displayName: titleKey },
          isActive: true,
          createdById: 9,
          createdByMembership: { user: { id: 9, name: 'A Staff Member' } },
          createdAt: new Date(),
          updatedAt: new Date(),
          requestedHubLocationId: 3,
          requestedHubLocation: { id: 3, name: 'Central' },
          requestedOpeningStock: 8,
          requestedReorderLevel: 2,
          imageId: null,
          inventory: [
            {
              hubLocationId: 3,
              hubLocation: { id: 3, name: 'Central' },
              quantity: 8,
              reorderLevel: 2,
            },
          ],
          suppliers: [],
        },
      ]);

      const result = await service.list(12, 9, new ProductListQueryDto());

      expect(result.data).toMatchObject([
        { currentStock: 0, hasLowStock: false, inventory: [], imageUrl: null },
      ]);
      expect(mocks.getFileSignedUrls).not.toHaveBeenCalled();
    },
  );

  it('returns null for an image URL when batch signing fails', async () => {
    const { service, mocks } = createService();
    mocks.findProducts.mockResolvedValue([
      {
        id: 20,
        sku: 'PRD-ABCDEF123456',
        productName: 'Product One',
        description: null,
        categoryId: 2,
        category: { id: 2, name: 'Tools' },
        costPrice: new Prisma.Decimal('12.30'),
        sellingPrice: new Prisma.Decimal('15.00'),
        returnability: ProductReturnability.RETURNABLE,
        statusId: 10,
        status: { titleKey: 'APPROVED', displayName: 'Approved' },
        isActive: true,
        createdById: 9,
        createdByMembership: { user: { id: 9, name: 'A Staff Member' } },
        createdAt: new Date(),
        updatedAt: new Date(),
        requestedHubLocationId: 3,
        requestedHubLocation: { id: 3, name: 'Central' },
        requestedOpeningStock: 0,
        requestedReorderLevel: 0,
        imageId: 77,
        inventory: [],
        suppliers: [],
      },
    ]);
    mocks.getFileSignedUrls.mockRejectedValue(
      new Error('private storage detail'),
    );

    const result = await service.list(12, 9, new ProductListQueryDto());

    expect(result.status).toBe(true);
    expect(result.data).toMatchObject([
      { imageId: 77, imageUrl: null, currentStock: 0, hasLowStock: false },
    ]);
    expect(mocks.loggerError).toHaveBeenCalledWith(
      expect.stringContaining('signed URL'),
      expect.any(String),
    );
  });

  it('approves a pending product and atomically initializes opening inventory and history', async () => {
    const { service, mocks } = createService();

    const result = await service.approve(12, 20, 9, '  Reviewed  ');

    expect(result).toMatchObject({
      status: true,
      message: PRODUCT_MESSAGES.APPROVED,
      data: {
        id: 20,
        sku: 'PRD-ABCDEF123456',
        approvalStatus: {
          id: 11,
          titleKey: 'APPROVED',
          displayName: 'Approved',
        },
        inventory: {
          id: 60,
          tenantId: 12,
          productId: 20,
          hubLocationId: 3,
          quantity: 25,
          reorderLevel: 5,
        },
      },
    });
    expect(mocks.updateProduct).toHaveBeenCalledWith({
      where: { id: 20, tenantId: 12, statusId: 10, isActive: true },
      data: { statusId: 11, updatedById: 9 },
    });
    expect(mocks.createInventory.mock.calls[0]?.[0]).toMatchObject({
      data: {
        tenantId: 12,
        productId: 20,
        hubLocationId: 3,
        quantity: 25,
        reorderLevel: 5,
      },
    });
    expect(mocks.createStockHistory.mock.calls[0]?.[0]).toMatchObject({
      data: {
        tenantId: 12,
        inventoryId: 60,
        movementType: StockMovementType.OPENING_STOCK,
        quantity: 25,
        previousQuantity: 0,
        newQuantity: 25,
        referenceType: StockReferenceType.PRODUCT_APPROVAL,
        referenceId: 20,
        remarks: 'Opening stock recorded on product approval',
        createdById: 9,
      },
    });
    expect(
      mocks.createApprovalHistory.mock.calls[
        mocks.createApprovalHistory.mock.calls.length - 1
      ]?.[0],
    ).toMatchObject({
      data: {
        tenantId: 12,
        productId: 20,
        fromStatusId: 10,
        toStatusId: 11,
        actionType: ProductApprovalAction.APPROVED,
        remarks: 'Reviewed',
        actedById: 9,
      },
    });
    expect(mocks.transaction).toHaveBeenCalledTimes(1);
  });

  it('creates zero-quantity inventory without a zero opening stock movement', async () => {
    const { service, mocks } = createService();
    mocks.findProduct.mockResolvedValue({
      id: 20,
      tenantId: 12,
      sku: 'PRD-ABCDEF123456',
      statusId: 10,
      isActive: true,
      categoryId: 2,
      requestedHubLocationId: 3,
      requestedOpeningStock: 0,
      requestedReorderLevel: 0,
    });

    const result = await service.approve(12, 20, 9);

    expect(result.status).toBe(true);
    expect(mocks.createInventory.mock.calls[0]?.[0]).toMatchObject({
      data: { quantity: 0, reorderLevel: 0 },
    });
    expect(mocks.createStockHistory).not.toHaveBeenCalled();
  });

  it.each([
    ['missing product', null],
    [
      'inactive product',
      {
        id: 20,
        tenantId: 12,
        sku: 'PRD-ABCDEF123456',
        statusId: 10,
        isActive: false,
        categoryId: 2,
        requestedHubLocationId: 3,
        requestedOpeningStock: 25,
        requestedReorderLevel: 5,
      },
    ],
  ])(
    'does not approve an unavailable or inactive product (%s)',
    async (_label, product) => {
      const { service, mocks } = createService();
      mocks.findProduct.mockResolvedValue(product);

      const result = await service.approve(12, 20, 9);

      expect(result.status).toBe(false);
      expect(mocks.updateProduct).not.toHaveBeenCalled();
      expect(mocks.createInventory).not.toHaveBeenCalled();
    },
  );

  it('does not approve products outside the authorized tenant', async () => {
    const { service, mocks } = createService();
    mocks.findProduct.mockResolvedValue(null);

    const result = await service.approve(88, 20, 9);

    expect(result).toEqual({
      status: false,
      message: PRODUCT_MESSAGES.APPROVAL_NOT_FOUND,
    });
    expect(mocks.findProduct.mock.calls[0]?.[0]).toMatchObject({
      where: { id: 20, tenantId: 88 },
    });
    expect(mocks.findPendingStatus).not.toHaveBeenCalled();
  });

  it.each([
    ['category', 'findCategory'],
    ['hub', 'findHub'],
    ['active supplier', 'findActiveProductSupplier'],
  ] as const)(
    'rejects approval when the %s is inactive or missing',
    async (_label, dependency) => {
      const { service, mocks } = createService();
      mocks[dependency].mockResolvedValue(null);

      const result = await service.approve(12, 20, 9);

      expect(result).toEqual({
        status: false,
        message: PRODUCT_MESSAGES.INVALID_APPROVAL_DEPENDENCIES,
      });
      expect(mocks.updateProduct).not.toHaveBeenCalled();
      expect(mocks.createInventory).not.toHaveBeenCalled();
    },
  );

  it('rejects non-pending products without creating inventory', async () => {
    const { service, mocks } = createService();
    mocks.findProduct.mockResolvedValue({
      id: 20,
      tenantId: 12,
      sku: 'PRD-ABCDEF123456',
      statusId: 11,
      isActive: true,
      categoryId: 2,
      requestedHubLocationId: 3,
      requestedOpeningStock: 25,
      requestedReorderLevel: 5,
    });

    const result = await service.approve(12, 20, 9);

    expect(result).toEqual({
      status: false,
      message: PRODUCT_MESSAGES.PRODUCT_NOT_PENDING,
    });
    expect(mocks.updateProduct).not.toHaveBeenCalled();
    expect(mocks.createInventory).not.toHaveBeenCalled();
  });

  it('aborts when the conditional approval update affects zero rows', async () => {
    const { service, mocks } = createService();
    mocks.updateProduct.mockResolvedValue({ count: 0 });

    const result = await service.approve(12, 20, 9);

    expect(result).toEqual({
      status: false,
      message: PRODUCT_MESSAGES.PRODUCT_NOT_PENDING,
    });
    expect(mocks.createInventory).not.toHaveBeenCalled();
    expect(mocks.createApprovalHistory).not.toHaveBeenCalled();
  });

  it('allows only one concurrent approval or rejection transition to win', async () => {
    const { service, mocks } = createService();
    mocks.updateProduct
      .mockResolvedValueOnce({ count: 1 })
      .mockResolvedValueOnce({ count: 0 });

    const results = await Promise.all([
      service.approve(12, 20, 9),
      service.reject(12, 20, 10, 'Not suitable'),
    ]);

    expect(results.filter(({ status }) => status)).toHaveLength(1);
    expect(results.filter(({ status }) => !status)).toHaveLength(1);
    expect(mocks.updateProduct).toHaveBeenCalledTimes(2);
    expect(mocks.createApprovalHistory).toHaveBeenCalledTimes(1);
    expect(mocks.createInventory.mock.calls.length).toBeLessThanOrEqual(1);
  });

  it('rolls back approval when inventory, stock history, or approval history fails', async () => {
    const failureStages: Array<
      [
        string,
        'createInventory' | 'createStockHistory' | 'createApprovalHistory',
      ]
    > = [
      ['inventory', 'createInventory'],
      ['stock history', 'createStockHistory'],
      ['approval history', 'createApprovalHistory'],
    ];

    for (const [stage, mockName] of failureStages) {
      const { service, mocks } = createService();
      mocks[mockName].mockRejectedValue(new Error(`${stage} failure`));

      const result = await service.approve(12, 20, 9);

      expect(result).toEqual({
        status: false,
        message: PRODUCT_MESSAGES.APPROVAL_FAILED,
      });
      expect(mocks.transaction).toHaveBeenCalledTimes(1);
      expect(mocks.loggerError).toHaveBeenCalledWith(
        expect.any(String),
        expect.any(String),
      );
    }
  });

  it('rejects a pending product with trimmed remarks and creates no stock records', async () => {
    const { service, mocks } = createService();

    const result = await service.reject(12, 20, 9, '  Missing documents  ');

    expect(result).toMatchObject({
      status: true,
      message: PRODUCT_MESSAGES.REJECTED,
      data: {
        id: 20,
        sku: 'PRD-ABCDEF123456',
        approvalStatus: {
          id: 12,
          titleKey: 'REJECTED',
          displayName: 'Rejected',
        },
        remarks: 'Missing documents',
      },
    });
    expect(mocks.updateProduct.mock.calls[0]?.[0]).toMatchObject({
      where: { id: 20, tenantId: 12, statusId: 10 },
      data: { statusId: 12, updatedById: 9 },
    });
    expect(
      mocks.createApprovalHistory.mock.calls[
        mocks.createApprovalHistory.mock.calls.length - 1
      ]?.[0],
    ).toMatchObject({
      data: {
        actionType: ProductApprovalAction.REJECTED,
        fromStatusId: 10,
        toStatusId: 12,
        remarks: 'Missing documents',
        actedById: 9,
      },
    });
    expect(mocks.createInventory).not.toHaveBeenCalled();
    expect(mocks.createStockHistory).not.toHaveBeenCalled();
  });

  it('rejects whitespace-only remarks and disallows rejection after approval', async () => {
    const whitespaceContext = createService();
    await expect(
      whitespaceContext.service.reject(12, 20, 9, '   '),
    ).resolves.toEqual({
      status: false,
      message: PRODUCT_MESSAGES.REJECTION_REMARKS_REQUIRED,
    });
    expect(whitespaceContext.mocks.transaction).not.toHaveBeenCalled();

    const approvedContext = createService();
    approvedContext.mocks.findProduct.mockResolvedValue({
      id: 20,
      tenantId: 12,
      sku: 'PRD-ABCDEF123456',
      statusId: 11,
      isActive: true,
      categoryId: 2,
      requestedHubLocationId: 3,
      requestedOpeningStock: 25,
      requestedReorderLevel: 5,
    });
    await expect(
      approvedContext.service.reject(12, 20, 9, 'Not approved'),
    ).resolves.toEqual({
      status: false,
      message: PRODUCT_MESSAGES.PRODUCT_NOT_PENDING,
    });
    expect(approvedContext.mocks.updateProduct).not.toHaveBeenCalled();
  });

  it('returns tenant-scoped approval history in chronological order', async () => {
    const { service, mocks } = createService();
    mocks.findProduct.mockResolvedValue({
      id: 20,
      approvalHistory: [
        {
          id: 50,
          productId: 20,
          fromStatus: null,
          toStatus: { id: 10, titleKey: 'PENDING', displayName: 'Pending' },
          actionType: ProductApprovalAction.SUBMITTED,
          remarks: null,
          actedById: 8,
          actedByMembership: { user: { name: 'Staff Member' } },
          createdAt: new Date('2026-12-26T10:00:00Z'),
        },
        {
          id: 51,
          productId: 20,
          fromStatus: { id: 10, titleKey: 'PENDING', displayName: 'Pending' },
          toStatus: { id: 11, titleKey: 'APPROVED', displayName: 'Approved' },
          actionType: ProductApprovalAction.APPROVED,
          remarks: 'Reviewed',
          actedById: 9,
          actedByMembership: { user: { name: 'Manager Member' } },
          createdAt: new Date('2026-12-27T10:00:00Z'),
        },
      ],
    });

    const result = await service.getApprovalHistory(12, 20);

    expect(result).toMatchObject({
      status: true,
      message: PRODUCT_MESSAGES.APPROVAL_HISTORY_RETRIEVED,
      data: {
        productId: 20,
        history: [
          { actionType: 'SUBMITTED', actorId: 8, actorName: 'Staff Member' },
          {
            actionType: 'APPROVED',
            actorId: 9,
            actorName: 'Manager Member',
            remarks: 'Reviewed',
          },
        ],
      },
    });
    expect(mocks.findProduct.mock.calls[0]?.[0]).toMatchObject({
      where: { id: 20, tenantId: 12 },
      select: {
        approvalHistory: {
          orderBy: [{ createdAt: 'asc' }, { id: 'asc' }],
        },
      },
    });
  });

  it('returns an empty history for an authorized product and hides cross-tenant products', async () => {
    const existing = createService();
    existing.mocks.findProduct.mockResolvedValue({
      id: 20,
      approvalHistory: [],
    });
    await expect(
      existing.service.getApprovalHistory(12, 20),
    ).resolves.toMatchObject({
      status: true,
      data: { productId: 20, history: [] },
    });

    const missing = createService();
    missing.mocks.findProduct.mockResolvedValue(null);
    await expect(missing.service.getApprovalHistory(88, 20)).resolves.toEqual({
      status: false,
      message: PRODUCT_MESSAGES.APPROVAL_NOT_FOUND,
    });
  });

  it('sets manager-only transition roles and authorized history roles', () => {
    const reflector = new Reflector();
    const rolesFor = (method: string): string[] | undefined => {
      const handler = Object.getOwnPropertyDescriptor(
        ProductController.prototype,
        method,
      )?.value as (...args: never[]) => unknown;
      return reflector.getAllAndOverride<string[]>('stockflow:required-role', [
        handler,
        ProductController,
      ]);
    };

    expect(rolesFor('approve')).toEqual([COMMON_ROLES.MANAGER]);
    expect(rolesFor('reject')).toEqual([COMMON_ROLES.MANAGER]);
    expect(rolesFor('approvalHistory')).toEqual([
      COMMON_ROLES.ADMIN,
      COMMON_ROLES.MANAGER,
      COMMON_ROLES.STAFF,
    ]);
  });
});
