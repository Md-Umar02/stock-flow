import { randomBytes } from 'crypto';
import { Injectable } from '@nestjs/common';
import {
  Prisma,
  ProductApprovalAction,
  StockMovementType,
  StockReferenceType,
} from '@prisma/client';
import { ApiLogger } from '../../logger/logger.service';
import { CommonResponseDTO } from '../common/common.dto';
import { PrismaService } from '../prisma/prisma.service';
import { StorageService } from '../storage/storage.service';
import {
  PRODUCT_LOG_MESSAGES,
  PRODUCT_MESSAGES,
  PRODUCT_STOCK_MESSAGES,
  PRODUCT_SKU_MAX_ATTEMPTS,
  PRODUCT_SKU_PREFIX,
  PRODUCT_STATUS_KEYS,
} from './product.constants';
import type {
  CreateProductInput,
  ProductApprovalHistoryResult,
  ProductApprovalResult,
  ProductListItem,
  ProductListQueryDto,
  ProductRejectionResult,
} from './product.dto';

type ProductDependencyReader = Pick<
  Prisma.TransactionClient,
  'category' | 'hubLocations' | 'suppliers'
>;

const createdProductSelect = {
  id: true,
  sku: true,
  productName: true,
  description: true,
  costPrice: true,
  sellingPrice: true,
  returnability: true,
  imageId: true,
  requestedHubLocationId: true,
  requestedOpeningStock: true,
  requestedReorderLevel: true,
  isActive: true,
  createdAt: true,
  updatedAt: true,
  status: { select: { id: true, titleKey: true, displayName: true } },
} satisfies Prisma.ProductsSelect;

const productSupplierSelect = {
  id: true,
  supplierId: true,
  purchasePrice: true,
  supplierSku: true,
  leadTimeDays: true,
  isPreferred: true,
  isActive: true,
} satisfies Prisma.ProductSuppliersSelect;

const productListSelect = {
  id: true,
  sku: true,
  productName: true,
  description: true,
  categoryId: true,
  category: { select: { id: true, name: true } },
  costPrice: true,
  sellingPrice: true,
  returnability: true,
  statusId: true,
  status: { select: { titleKey: true, displayName: true } },
  isActive: true,
  createdById: true,
  createdByMembership: {
    select: { user: { select: { id: true, name: true } } },
  },
  createdAt: true,
  updatedAt: true,
  requestedHubLocationId: true,
  requestedHubLocation: { select: { id: true, name: true } },
  requestedOpeningStock: true,
  requestedReorderLevel: true,
  imageId: true,
  inventory: {
    select: {
      hubLocationId: true,
      hubLocation: { select: { id: true, name: true } },
      quantity: true,
      reorderLevel: true,
    },
    orderBy: [{ hubLocationId: 'asc' }, { id: 'asc' }],
  },
  suppliers: {
    select: {
      supplierId: true,
      purchasePrice: true,
      supplierSku: true,
      leadTimeDays: true,
      isPreferred: true,
      isActive: true,
      supplier: {
        select: { supplierCode: true, supplierName: true, isActive: true },
      },
    },
    orderBy: [{ supplierId: 'asc' }, { id: 'asc' }],
  },
} satisfies Prisma.ProductsSelect;

const approvalProductSelect = {
  id: true,
  tenantId: true,
  sku: true,
  statusId: true,
  isActive: true,
  categoryId: true,
  requestedHubLocationId: true,
  requestedOpeningStock: true,
  requestedReorderLevel: true,
} satisfies Prisma.ProductsSelect;

const approvalStatusSelect = {
  id: true,
  titleKey: true,
  displayName: true,
} satisfies Prisma.ProductApprovalStatusSelect;

const approvalHistorySelect = {
  id: true,
  productId: true,
  fromStatus: {
    select: { id: true, titleKey: true, displayName: true },
  },
  toStatus: {
    select: { id: true, titleKey: true, displayName: true },
  },
  actionType: true,
  remarks: true,
  actedById: true,
  actedByMembership: {
    select: { user: { select: { name: true } } },
  },
  createdAt: true,
} satisfies Prisma.ProductApprovalHistorySelect;

type ProductListRecord = Prisma.ProductsGetPayload<{
  select: typeof productListSelect;
}>;

function errorTrace(error: unknown): string | undefined {
  return error instanceof Error ? error.stack : undefined;
}

function isSkuUniqueCollision(error: unknown): boolean {
  if (
    !(error instanceof Prisma.PrismaClientKnownRequestError) ||
    error.code !== 'P2002'
  ) {
    return false;
  }

  const target = error.meta?.target;
  if (Array.isArray(target)) {
    const normalized = target.map((field) => String(field).toLowerCase());
    return normalized.includes('sku') && normalized.includes('tenantid');
  }
  if (typeof target === 'string') {
    const normalized = target.toLowerCase();
    return (
      normalized.includes('products_tenantid_sku_key') ||
      (normalized.includes('sku') && normalized.includes('tenantid'))
    );
  }
  return false;
}

function uploadedFileId(value: unknown, tenantId: number): number | null {
  if (
    typeof value !== 'object' ||
    value === null ||
    !('id' in value) ||
    !('tenantId' in value)
  ) {
    return null;
  }
  const id = value.id;
  return typeof id === 'number' &&
    Number.isSafeInteger(id) &&
    id > 0 &&
    value.tenantId === tenantId
    ? id
    : null;
}

@Injectable()
export class ProductService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly storage: StorageService,
    private readonly logger: ApiLogger,
  ) {}

  private generateSku(): string {
    return `${PRODUCT_SKU_PREFIX}${randomBytes(6).toString('hex').toUpperCase()}`;
  }

  private async validateReferences(
    db: ProductDependencyReader,
    tenantId: number,
    input: CreateProductInput,
  ): Promise<void> {
    if (input.suppliers.length === 0) {
      throw new ProductValidationError(PRODUCT_MESSAGES.INVALID_SUPPLIERS);
    }

    const supplierIds = input.suppliers.map(({ supplierId }) => supplierId);
    if (new Set(supplierIds).size !== supplierIds.length) {
      throw new ProductValidationError(PRODUCT_MESSAGES.DUPLICATE_SUPPLIERS);
    }
    if (
      input.suppliers.filter(({ isPreferred }) => isPreferred === true).length >
      1
    ) {
      throw new ProductValidationError(
        PRODUCT_MESSAGES.TOO_MANY_PREFERRED_SUPPLIERS,
      );
    }

    const [category, hub, suppliers] = await Promise.all([
      db.category.findFirst({
        where: { id: input.categoryId, isActive: true },
        select: { id: true },
      }),
      db.hubLocations.findFirst({
        where: {
          id: input.hubLocationId,
          tenantId,
          isActive: true,
        },
        select: { id: true },
      }),
      db.suppliers.findMany({
        where: { id: { in: supplierIds }, tenantId, isActive: true },
        select: { id: true },
      }),
    ]);

    if (!category) {
      throw new ProductValidationError(PRODUCT_MESSAGES.INVALID_CATEGORY);
    }
    if (!hub) {
      throw new ProductValidationError(PRODUCT_MESSAGES.INVALID_HUB);
    }
    if (suppliers.length !== supplierIds.length) {
      throw new ProductValidationError(PRODUCT_MESSAGES.INVALID_SUPPLIERS);
    }
  }

  private async createWithSkuRetries(
    tenantId: number,
    userId: number,
    input: CreateProductInput,
    imageId: number | undefined,
  ): Promise<{
    product: Prisma.ProductsGetPayload<{ select: typeof createdProductSelect }>;
    suppliers: Prisma.ProductSuppliersGetPayload<{
      select: typeof productSupplierSelect;
    }>[];
  }> {
    for (let attempt = 0; attempt < PRODUCT_SKU_MAX_ATTEMPTS; attempt += 1) {
      const sku = this.generateSku();
      try {
        return await this.prisma.$transaction(async (tx) => {
          await this.validateReferences(tx, tenantId, input);

          const pendingStatus = await tx.productApprovalStatus.findUnique({
            where: { titleKey: PRODUCT_STATUS_KEYS.PENDING },
            select: { id: true },
          });
          if (!pendingStatus) {
            throw new ProductApprovalStatusError();
          }

          const product = await tx.products.create({
            data: {
              tenantId,
              sku,
              productName: input.productName,
              description: input.description,
              categoryId: input.categoryId,
              statusId: pendingStatus.id,
              costPrice: new Prisma.Decimal(input.costPrice),
              sellingPrice: new Prisma.Decimal(input.sellingPrice),
              returnability: input.returnability,
              imageId,
              requestedHubLocationId: input.hubLocationId,
              requestedOpeningStock: input.openingStock,
              requestedReorderLevel: input.reorderLevel,
              createdById: userId,
            },
            select: createdProductSelect,
          });

          await tx.productSuppliers.createMany({
            data: input.suppliers.map((supplier) => ({
              tenantId,
              productId: product.id,
              supplierId: supplier.supplierId,
              purchasePrice: new Prisma.Decimal(supplier.purchasePrice),
              supplierSku: supplier.supplierSku,
              leadTimeDays: supplier.leadTimeDays,
              isPreferred: supplier.isPreferred ?? false,
            })),
          });

          const suppliers = await tx.productSuppliers.findMany({
            where: { tenantId, productId: product.id },
            select: productSupplierSelect,
            orderBy: [{ supplierId: 'asc' }, { id: 'asc' }],
          });

          await tx.productApprovalHistory.create({
            data: {
              tenantId,
              productId: product.id,
              fromStatusId: null,
              toStatusId: pendingStatus.id,
              actionType: ProductApprovalAction.SUBMITTED,
              actedById: userId,
            },
            select: { id: true },
          });

          return { product, suppliers };
        });
      } catch (error: unknown) {
        if (!isSkuUniqueCollision(error)) throw error;
        if (attempt === PRODUCT_SKU_MAX_ATTEMPTS - 1) {
          throw new ProductSkuGenerationError();
        }
      }
    }

    throw new ProductSkuGenerationError();
  }

  async create(
    tenantId: number,
    userId: number,
    input: CreateProductInput,
    image?: Express.Multer.File,
  ): Promise<CommonResponseDTO> {
    let imageId: number | undefined;

    try {
      await this.validateReferences(this.prisma, tenantId, input);

      if (image) {
        const upload = await this.storage.uploadImage({
          buffer: image.buffer,
          originalFileName: image.originalname,
          tenantId,
          uploadedById: userId,
        });
        if (!upload.status) {
          return {
            status: false,
            message: upload.message || PRODUCT_MESSAGES.IMAGE_UPLOAD_FAILED,
          };
        }
        const uploadData: unknown = upload.data;
        const uploadedId = uploadedFileId(uploadData, tenantId);
        if (uploadedId === null) {
          throw new ProductImageUploadError();
        }
        imageId = uploadedId;
      }

      const created = await this.createWithSkuRetries(
        tenantId,
        userId,
        input,
        imageId,
      );
      return {
        status: true,
        message: PRODUCT_MESSAGES.CREATED,
        data: { ...created.product, suppliers: created.suppliers },
      };
    } catch (error: unknown) {
      if (imageId !== undefined) {
        const cleaned = await this.storage.cleanupUnattachedProductImage(
          imageId,
          tenantId,
        );
        if (!cleaned) {
          this.logger.error(
            `${PRODUCT_LOG_MESSAGES.IMAGE_CLEANUP_ERROR} (fileId: ${imageId}, tenantId: ${tenantId})`,
            errorTrace(error),
          );
        }
      }

      if (error instanceof ProductValidationError) {
        return { status: false, message: error.message };
      }
      if (error instanceof ProductApprovalStatusError) {
        return {
          status: false,
          message: PRODUCT_MESSAGES.PENDING_STATUS_UNAVAILABLE,
        };
      }
      if (error instanceof ProductSkuGenerationError) {
        return {
          status: false,
          message: PRODUCT_MESSAGES.SKU_GENERATION_FAILED,
        };
      }
      if (error instanceof ProductImageUploadError) {
        return { status: false, message: PRODUCT_MESSAGES.IMAGE_UPLOAD_FAILED };
      }

      this.logger.error(PRODUCT_LOG_MESSAGES.CREATE_ERROR, errorTrace(error));
      if (
        error instanceof Prisma.PrismaClientKnownRequestError &&
        error.code === 'P2002'
      ) {
        return {
          status: false,
          message: PRODUCT_MESSAGES.INVALID_PRODUCT_DETAILS,
        };
      }
      return { status: false, message: PRODUCT_MESSAGES.CREATE_FAILED };
    }
  }

  async approve(
    tenantId: number,
    productId: number,
    managerId: number,
    remarks?: string,
  ): Promise<CommonResponseDTO> {
    const normalizedRemarks = remarks?.trim() || undefined;
    try {
      const result = await this.prisma.$transaction(async (tx) => {
        const product = await tx.products.findFirst({
          where: { id: productId, tenantId },
          select: approvalProductSelect,
        });
        if (!product)
          throw new ProductApprovalError(PRODUCT_MESSAGES.APPROVAL_NOT_FOUND);
        if (!product.isActive)
          throw new ProductApprovalError(PRODUCT_MESSAGES.PRODUCT_INACTIVE);

        const [pendingStatus, approvedStatus, category, hub, activeSupplier] =
          await Promise.all([
            tx.productApprovalStatus.findUnique({
              where: { titleKey: PRODUCT_STATUS_KEYS.PENDING },
              select: approvalStatusSelect,
            }),
            tx.productApprovalStatus.findUnique({
              where: { titleKey: PRODUCT_STATUS_KEYS.APPROVED },
              select: approvalStatusSelect,
            }),
            tx.category.findFirst({
              where: { id: product.categoryId, isActive: true },
              select: { id: true },
            }),
            tx.hubLocations.findFirst({
              where: {
                id: product.requestedHubLocationId,
                tenantId,
                isActive: true,
              },
              select: { id: true },
            }),
            tx.productSuppliers.findFirst({
              where: {
                tenantId,
                productId,
                isActive: true,
                supplier: { isActive: true },
              },
              select: { id: true },
            }),
          ]);

        if (!pendingStatus || !approvedStatus) {
          throw new ProductApprovalError(
            PRODUCT_MESSAGES.APPROVAL_STATUS_UNAVAILABLE,
          );
        }
        if (product.statusId !== pendingStatus.id) {
          throw new ProductApprovalError(PRODUCT_MESSAGES.PRODUCT_NOT_PENDING);
        }
        if (!category || !hub || !activeSupplier) {
          throw new ProductApprovalError(
            PRODUCT_MESSAGES.INVALID_APPROVAL_DEPENDENCIES,
          );
        }
        if (
          !Number.isSafeInteger(product.requestedOpeningStock) ||
          product.requestedOpeningStock < 0 ||
          !Number.isSafeInteger(product.requestedReorderLevel) ||
          product.requestedReorderLevel < 0
        ) {
          throw new ProductApprovalError(
            PRODUCT_MESSAGES.INVALID_REQUESTED_STOCK,
          );
        }

        const transition = await tx.products.updateMany({
          where: {
            id: productId,
            tenantId,
            statusId: pendingStatus.id,
            isActive: true,
          },
          data: { statusId: approvedStatus.id, updatedById: managerId },
        });
        if (transition.count !== 1) {
          throw new ProductApprovalError(PRODUCT_MESSAGES.PRODUCT_NOT_PENDING);
        }

        const inventory = await tx.inventory.create({
          data: {
            tenantId,
            productId,
            hubLocationId: product.requestedHubLocationId,
            quantity: product.requestedOpeningStock,
            reorderLevel: product.requestedReorderLevel,
          },
          select: {
            id: true,
            tenantId: true,
            productId: true,
            hubLocationId: true,
            quantity: true,
            reorderLevel: true,
            createdAt: true,
            updatedAt: true,
          },
        });

        if (product.requestedOpeningStock > 0) {
          await tx.stockHistory.create({
            data: {
              tenantId,
              inventoryId: inventory.id,
              movementType: StockMovementType.OPENING_STOCK,
              quantity: product.requestedOpeningStock,
              previousQuantity: 0,
              newQuantity: product.requestedOpeningStock,
              referenceType: StockReferenceType.PRODUCT_APPROVAL,
              referenceId: productId,
              remarks: PRODUCT_STOCK_MESSAGES.OPENING_STOCK_RECORDED,
              createdById: managerId,
            },
            select: { id: true },
          });
        }

        const approvalHistory = await tx.productApprovalHistory.create({
          data: {
            tenantId,
            productId,
            fromStatusId: pendingStatus.id,
            toStatusId: approvedStatus.id,
            actionType: ProductApprovalAction.APPROVED,
            remarks: normalizedRemarks,
            actedById: managerId,
          },
          select: { createdAt: true },
        });

        return {
          id: product.id,
          sku: product.sku,
          approvalStatus: approvedStatus,
          inventory,
          approvalTimestamp: approvalHistory.createdAt,
        } satisfies ProductApprovalResult;
      });

      return {
        status: true,
        message: PRODUCT_MESSAGES.APPROVED,
        data: result,
      };
    } catch (error: unknown) {
      if (error instanceof ProductApprovalError) {
        return { status: false, message: error.message };
      }
      this.logger.error(PRODUCT_LOG_MESSAGES.APPROVAL_ERROR, errorTrace(error));
      if (
        error instanceof Prisma.PrismaClientKnownRequestError &&
        error.code === 'P2002'
      ) {
        return {
          status: false,
          message: PRODUCT_MESSAGES.INVENTORY_ALREADY_INITIALIZED,
        };
      }
      return { status: false, message: PRODUCT_MESSAGES.APPROVAL_FAILED };
    }
  }

  async reject(
    tenantId: number,
    productId: number,
    managerId: number,
    remarks: string,
  ): Promise<CommonResponseDTO> {
    const normalizedRemarks = remarks.trim();
    if (!normalizedRemarks) {
      return {
        status: false,
        message: PRODUCT_MESSAGES.REJECTION_REMARKS_REQUIRED,
      };
    }

    try {
      const result = await this.prisma.$transaction(async (tx) => {
        const product = await tx.products.findFirst({
          where: { id: productId, tenantId },
          select: approvalProductSelect,
        });
        if (!product)
          throw new ProductApprovalError(PRODUCT_MESSAGES.APPROVAL_NOT_FOUND);

        const [pendingStatus, rejectedStatus] = await Promise.all([
          tx.productApprovalStatus.findUnique({
            where: { titleKey: PRODUCT_STATUS_KEYS.PENDING },
            select: approvalStatusSelect,
          }),
          tx.productApprovalStatus.findUnique({
            where: { titleKey: PRODUCT_STATUS_KEYS.REJECTED },
            select: approvalStatusSelect,
          }),
        ]);
        if (!pendingStatus || !rejectedStatus) {
          throw new ProductApprovalError(
            PRODUCT_MESSAGES.APPROVAL_STATUS_UNAVAILABLE,
          );
        }
        if (product.statusId !== pendingStatus.id) {
          throw new ProductApprovalError(PRODUCT_MESSAGES.PRODUCT_NOT_PENDING);
        }

        const transition = await tx.products.updateMany({
          where: { id: productId, tenantId, statusId: pendingStatus.id },
          data: { statusId: rejectedStatus.id, updatedById: managerId },
        });
        if (transition.count !== 1) {
          throw new ProductApprovalError(PRODUCT_MESSAGES.PRODUCT_NOT_PENDING);
        }

        const history = await tx.productApprovalHistory.create({
          data: {
            tenantId,
            productId,
            fromStatusId: pendingStatus.id,
            toStatusId: rejectedStatus.id,
            actionType: ProductApprovalAction.REJECTED,
            remarks: normalizedRemarks,
            actedById: managerId,
          },
          select: { createdAt: true },
        });

        return {
          id: product.id,
          sku: product.sku,
          approvalStatus: rejectedStatus,
          remarks: normalizedRemarks,
          rejectionTimestamp: history.createdAt,
        } satisfies ProductRejectionResult;
      });

      return { status: true, message: PRODUCT_MESSAGES.REJECTED, data: result };
    } catch (error: unknown) {
      if (error instanceof ProductApprovalError) {
        return { status: false, message: error.message };
      }
      this.logger.error(
        PRODUCT_LOG_MESSAGES.REJECTION_ERROR,
        errorTrace(error),
      );
      return { status: false, message: PRODUCT_MESSAGES.REJECTION_FAILED };
    }
  }

  async getApprovalHistory(
    tenantId: number,
    productId: number,
  ): Promise<CommonResponseDTO> {
    try {
      const product = await this.prisma.products.findFirst({
        where: { id: productId, tenantId },
        select: {
          id: true,
          approvalHistory: {
            select: approvalHistorySelect,
            orderBy: [{ createdAt: 'asc' }, { id: 'asc' }],
          },
        },
      });
      if (!product) {
        return {
          status: false,
          message: PRODUCT_MESSAGES.APPROVAL_NOT_FOUND,
        };
      }

      const data: ProductApprovalHistoryResult = {
        productId: product.id,
        history: product.approvalHistory.map((history) => ({
          id: history.id,
          productId: history.productId,
          previousStatus: history.fromStatus,
          newStatus: history.toStatus,
          actionType: history.actionType,
          remarks: history.remarks,
          actorId: history.actedById,
          actorName: history.actedByMembership.user.name,
          createdAt: history.createdAt,
        })),
      };
      return {
        status: true,
        message: PRODUCT_MESSAGES.APPROVAL_HISTORY_RETRIEVED,
        data,
      };
    } catch (error: unknown) {
      this.logger.error(
        PRODUCT_LOG_MESSAGES.APPROVAL_HISTORY_ERROR,
        errorTrace(error),
      );
      return {
        status: false,
        message: PRODUCT_MESSAGES.APPROVAL_HISTORY_FAILED,
      };
    }
  }

  async list(
    tenantId: number,
    userId: number,
    query: ProductListQueryDto,
  ): Promise<CommonResponseDTO> {
    try {
      const filters: Prisma.ProductsWhereInput[] = [];
      if (query.search) {
        filters.push({
          OR: [
            { productName: { contains: query.search, mode: 'insensitive' } },
            { sku: { contains: query.search, mode: 'insensitive' } },
          ],
        });
      }
      if (query.categoryId !== undefined)
        filters.push({ categoryId: query.categoryId });
      if (query.statusId !== undefined)
        filters.push({ statusId: query.statusId });
      if (query.isActive !== undefined)
        filters.push({ isActive: query.isActive });
      if (query.supplierId !== undefined) {
        filters.push({
          suppliers: { some: { tenantId, supplierId: query.supplierId } },
        });
      }
      if (query.hubLocationId !== undefined) {
        filters.push({
          OR: [
            {
              status: { titleKey: PRODUCT_STATUS_KEYS.APPROVED },
              inventory: {
                some: { tenantId, hubLocationId: query.hubLocationId },
              },
            },
            {
              status: {
                titleKey: {
                  in: [
                    PRODUCT_STATUS_KEYS.PENDING,
                    PRODUCT_STATUS_KEYS.REJECTED,
                  ],
                },
              },
              requestedHubLocationId: query.hubLocationId,
            },
          ],
        });
      }

      const records = await this.prisma.products.findMany({
        where: { tenantId, AND: filters },
        select: productListSelect,
        orderBy: [{ createdAt: 'desc' }, { id: 'desc' }],
      });
      const imageIds = records.flatMap((product) =>
        product.imageId === null ? [] : [product.imageId],
      );
      let imageUrls = new Map<number, string | null>();
      if (imageIds.length > 0) {
        try {
          imageUrls = await this.storage.getFileSignedUrls(
            imageIds,
            tenantId,
            userId,
          );
        } catch (error: unknown) {
          this.logger.error(
            PRODUCT_LOG_MESSAGES.SIGNED_URLS_ERROR,
            errorTrace(error),
          );
        }
      }

      return {
        status: true,
        message: PRODUCT_MESSAGES.LISTED,
        data: records.map((product) =>
          this.toProductListItem(product, imageUrls),
        ),
      };
    } catch (error: unknown) {
      this.logger.error(PRODUCT_LOG_MESSAGES.LIST_ERROR, errorTrace(error));
      return { status: false, message: PRODUCT_MESSAGES.LIST_FAILED };
    }
  }

  private toProductListItem(
    product: ProductListRecord,
    imageUrls: Map<number, string | null>,
  ): ProductListItem {
    const isApproved = product.status.titleKey === PRODUCT_STATUS_KEYS.APPROVED;
    const inventory = isApproved
      ? product.inventory.map((item) => ({
          hubLocationId: item.hubLocationId,
          hubLocation: item.hubLocation,
          quantity: item.quantity,
          reorderLevel: item.reorderLevel,
          isLowStock: item.quantity <= item.reorderLevel,
        }))
      : [];
    return {
      id: product.id,
      sku: product.sku,
      productName: product.productName,
      description: product.description,
      categoryId: product.categoryId,
      category: product.category,
      costPrice: product.costPrice.toFixed(2),
      sellingPrice: product.sellingPrice.toFixed(2),
      returnability: product.returnability,
      statusId: product.statusId,
      statusTitleKey: product.status.titleKey,
      approvalStatus: product.status.displayName,
      isActive: product.isActive,
      createdById: product.createdById,
      createdBy: product.createdByMembership.user,
      createdAt: product.createdAt,
      updatedAt: product.updatedAt,
      requestedHubLocationId: product.requestedHubLocationId,
      requestedHubLocation: product.requestedHubLocation,
      requestedOpeningStock: product.requestedOpeningStock,
      requestedReorderLevel: product.requestedReorderLevel,
      currentStock: inventory.reduce((total, item) => total + item.quantity, 0),
      hasLowStock: inventory.some((item) => item.isLowStock),
      inventory,
      suppliers: product.suppliers.map((mapping) => ({
        supplierId: mapping.supplierId,
        supplierCode: mapping.supplier.supplierCode,
        supplierName: mapping.supplier.supplierName,
        purchasePrice: mapping.purchasePrice.toFixed(2),
        supplierSku: mapping.supplierSku,
        leadTimeDays: mapping.leadTimeDays,
        isPreferred: mapping.isPreferred,
        isActive: mapping.isActive,
        supplierIsActive: mapping.supplier.isActive,
      })),
      imageId: product.imageId,
      imageUrl:
        product.imageId === null
          ? null
          : (imageUrls.get(product.imageId) ?? null),
    };
  }
}

class ProductValidationError extends Error {}

class ProductApprovalStatusError extends Error {}

class ProductSkuGenerationError extends Error {}

class ProductImageUploadError extends Error {}

class ProductApprovalError extends Error {}
