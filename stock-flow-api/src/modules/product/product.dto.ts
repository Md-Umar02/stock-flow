import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { plainToInstance, Transform, Type } from 'class-transformer';
import {
  ArrayMinSize,
  IsArray,
  IsBoolean,
  IsEnum,
  IsInt,
  IsNotEmpty,
  IsNumber,
  IsOptional,
  IsString,
  Max,
  MaxLength,
  Min,
  ValidateNested,
} from 'class-validator';
import { ProductReturnability } from '@prisma/client';
import { MAX_DATABASE_ID } from '../locations/location.dto';
import { PRODUCT_FIELD_LIMITS } from './product.constants';

function parseMultipartNumber({ value }: { value: unknown }): unknown {
  if (typeof value === 'number') return value;
  if (typeof value !== 'string') return value;

  const normalized = value.trim();
  if (!/^-?(?:\d+(?:\.\d*)?|\.\d+)$/.test(normalized)) return value;

  const parsed = Number(normalized);
  return Number.isFinite(parsed) ? parsed : value;
}

function isUnknownArray(value: unknown): value is unknown[] {
  return Array.isArray(value);
}

function parseSuppliersJson({ value }: { value: unknown }): unknown {
  if (typeof value !== 'string') {
    if (!isUnknownArray(value)) return value;
    return value.map((supplier) =>
      typeof supplier === 'object' && supplier !== null
        ? plainToInstance(CreateProductSupplierDto, supplier)
        : supplier,
    );
  }
  try {
    const parsed: unknown = JSON.parse(value);
    if (!isUnknownArray(parsed)) return parsed;
    return parsed.map((supplier) =>
      typeof supplier === 'object' && supplier !== null
        ? plainToInstance(CreateProductSupplierDto, supplier)
        : supplier,
    );
  } catch {
    return value;
  }
}

function parseQueryBoolean({ value }: { value: unknown }): unknown {
  if (value === 'true') return true;
  if (value === 'false') return false;
  return value;
}

export class CreateProductSupplierDto {
  @ApiProperty({ minimum: 1, maximum: MAX_DATABASE_ID })
  @IsInt()
  @Min(1)
  @Max(MAX_DATABASE_ID)
  supplierId!: number;

  @ApiProperty({ minimum: 0, maximum: PRODUCT_FIELD_LIMITS.PRICE_MAX })
  @IsNumber({ maxDecimalPlaces: 2 })
  @Min(0)
  @Max(PRODUCT_FIELD_LIMITS.PRICE_MAX)
  purchasePrice!: number;

  @ApiPropertyOptional({ maxLength: PRODUCT_FIELD_LIMITS.SUPPLIER_SKU })
  @IsOptional()
  @IsString()
  @MaxLength(PRODUCT_FIELD_LIMITS.SUPPLIER_SKU)
  supplierSku?: string;

  @ApiPropertyOptional({
    minimum: 0,
    maximum: PRODUCT_FIELD_LIMITS.INTEGER_MAX,
  })
  @IsOptional()
  @IsInt()
  @Min(0)
  @Max(PRODUCT_FIELD_LIMITS.INTEGER_MAX)
  leadTimeDays?: number;

  @ApiPropertyOptional({ default: false })
  @IsOptional()
  @IsBoolean()
  isPreferred?: boolean;
}

export class CreateProductDto {
  @ApiProperty({ maxLength: PRODUCT_FIELD_LIMITS.PRODUCT_NAME })
  @Transform(({ value }: { value: unknown }) =>
    typeof value === 'string' ? value.trim() : value,
  )
  @IsString()
  @IsNotEmpty()
  @MaxLength(PRODUCT_FIELD_LIMITS.PRODUCT_NAME)
  productName!: string;

  @ApiPropertyOptional()
  @IsOptional()
  @Transform(({ value }: { value: unknown }) =>
    typeof value === 'string' ? value.trim() : value,
  )
  @IsString()
  description?: string;

  @ApiProperty({ minimum: 1, maximum: MAX_DATABASE_ID })
  @Transform(parseMultipartNumber)
  @IsInt()
  @Min(1)
  @Max(MAX_DATABASE_ID)
  categoryId!: number;

  @ApiProperty({ minimum: 0, maximum: PRODUCT_FIELD_LIMITS.PRICE_MAX })
  @Transform(parseMultipartNumber)
  @IsNumber({ maxDecimalPlaces: 2 })
  @Min(0)
  @Max(PRODUCT_FIELD_LIMITS.PRICE_MAX)
  costPrice!: number;

  @ApiProperty({ minimum: 0, maximum: PRODUCT_FIELD_LIMITS.PRICE_MAX })
  @Transform(parseMultipartNumber)
  @IsNumber({ maxDecimalPlaces: 2 })
  @Min(0)
  @Max(PRODUCT_FIELD_LIMITS.PRICE_MAX)
  sellingPrice!: number;

  @ApiProperty({ enum: ProductReturnability })
  @IsEnum(ProductReturnability)
  returnability!: ProductReturnability;

  @ApiProperty({ minimum: 1, maximum: MAX_DATABASE_ID })
  @Transform(parseMultipartNumber)
  @IsInt()
  @Min(1)
  @Max(MAX_DATABASE_ID)
  hubLocationId!: number;

  @ApiProperty({ minimum: 0, maximum: PRODUCT_FIELD_LIMITS.INTEGER_MAX })
  @Transform(parseMultipartNumber)
  @IsInt()
  @Min(0)
  @Max(PRODUCT_FIELD_LIMITS.INTEGER_MAX)
  openingStock!: number;

  @ApiProperty({ minimum: 0, maximum: PRODUCT_FIELD_LIMITS.INTEGER_MAX })
  @Transform(parseMultipartNumber)
  @IsInt()
  @Min(0)
  @Max(PRODUCT_FIELD_LIMITS.INTEGER_MAX)
  reorderLevel!: number;

  @ApiProperty({
    type: 'string',
    example: '[{"supplierId":12,"purchasePrice":125.50,"isPreferred":true}]',
    description: 'JSON array of supplier mapping objects',
  })
  @Transform(parseSuppliersJson)
  @IsArray()
  @ArrayMinSize(1)
  @ValidateNested({ each: true })
  @Type(() => CreateProductSupplierDto)
  suppliers!: CreateProductSupplierDto[];
}

export class ProductListQueryDto {
  @ApiPropertyOptional()
  @IsOptional()
  @Transform(({ value }: { value: unknown }) =>
    typeof value === 'string' ? value.trim() : value,
  )
  @IsString()
  search?: string;

  @ApiPropertyOptional({ minimum: 1, maximum: MAX_DATABASE_ID })
  @IsOptional()
  @Transform(parseMultipartNumber)
  @IsInt()
  @Min(1)
  @Max(MAX_DATABASE_ID)
  categoryId?: number;

  @ApiPropertyOptional({ minimum: 1, maximum: MAX_DATABASE_ID })
  @IsOptional()
  @Transform(parseMultipartNumber)
  @IsInt()
  @Min(1)
  @Max(MAX_DATABASE_ID)
  statusId?: number;

  @ApiPropertyOptional({ minimum: 1, maximum: MAX_DATABASE_ID })
  @IsOptional()
  @Transform(parseMultipartNumber)
  @IsInt()
  @Min(1)
  @Max(MAX_DATABASE_ID)
  hubLocationId?: number;

  @ApiPropertyOptional({ minimum: 1, maximum: MAX_DATABASE_ID })
  @IsOptional()
  @Transform(parseMultipartNumber)
  @IsInt()
  @Min(1)
  @Max(MAX_DATABASE_ID)
  supplierId?: number;

  @ApiPropertyOptional({ type: Boolean })
  @IsOptional()
  @Transform(parseQueryBoolean)
  @IsBoolean()
  isActive?: boolean;
}

export class ProductIdDto {
  @ApiProperty({ minimum: 1, maximum: MAX_DATABASE_ID })
  @Transform(parseMultipartNumber)
  @IsInt()
  @Min(1)
  @Max(MAX_DATABASE_ID)
  id!: number;
}

export class ProductApprovalRemarksDto {
  @ApiPropertyOptional()
  @IsOptional()
  @Transform(({ value }: { value: unknown }) =>
    typeof value === 'string' ? value.trim() : value,
  )
  @IsString()
  remarks?: string;
}

export class ProductRejectionRemarksDto {
  @ApiProperty()
  @Transform(({ value }: { value: unknown }) =>
    typeof value === 'string' ? value.trim() : value,
  )
  @IsString()
  @IsNotEmpty()
  remarks!: string;
}

export interface ProductSupplierInput {
  supplierId: number;
  purchasePrice: number;
  supplierSku?: string;
  leadTimeDays?: number;
  isPreferred?: boolean;
}

export interface CreateProductInput {
  productName: string;
  description?: string;
  categoryId: number;
  costPrice: number;
  sellingPrice: number;
  returnability: ProductReturnability;
  hubLocationId: number;
  openingStock: number;
  reorderLevel: number;
  suppliers: ProductSupplierInput[];
}

export interface ProductCategoryDetails {
  id: number;
  name: string;
}

export interface ProductCreatedByDetails {
  id: number;
  name: string;
}

export interface ProductInventoryListItem {
  hubLocationId: number;
  hubLocation: { id: number; name: string };
  quantity: number;
  reorderLevel: number;
  isLowStock: boolean;
}

export interface ProductSupplierListItem {
  supplierId: number;
  supplierCode: string;
  supplierName: string;
  purchasePrice: string;
  supplierSku: string | null;
  leadTimeDays: number | null;
  isPreferred: boolean;
  isActive: boolean;
  supplierIsActive: boolean;
}

export interface ProductListItem {
  id: number;
  sku: string;
  productName: string;
  description: string | null;
  categoryId: number;
  category: ProductCategoryDetails;
  costPrice: string;
  sellingPrice: string;
  returnability: ProductReturnability;
  statusId: number;
  statusTitleKey: string;
  approvalStatus: string;
  isActive: boolean;
  createdById: number;
  createdBy: ProductCreatedByDetails;
  createdAt: Date;
  updatedAt: Date;
  requestedHubLocationId: number;
  requestedHubLocation: { id: number; name: string };
  requestedOpeningStock: number;
  requestedReorderLevel: number;
  currentStock: number;
  hasLowStock: boolean;
  inventory: ProductInventoryListItem[];
  suppliers: ProductSupplierListItem[];
  imageId: number | null;
  imageUrl: string | null;
}

export interface ProductApprovalInventoryResult {
  id: number;
  tenantId: number;
  productId: number;
  hubLocationId: number;
  quantity: number;
  reorderLevel: number;
  createdAt: Date;
  updatedAt: Date;
}

export interface ProductApprovalResult {
  id: number;
  sku: string;
  approvalStatus: { id: number; titleKey: string; displayName: string };
  inventory: ProductApprovalInventoryResult;
  approvalTimestamp: Date;
}

export interface ProductRejectionResult {
  id: number;
  sku: string;
  approvalStatus: { id: number; titleKey: string; displayName: string };
  remarks: string;
  rejectionTimestamp: Date;
}

export interface ProductApprovalHistoryItem {
  id: number;
  productId: number;
  previousStatus: { id: number; titleKey: string; displayName: string } | null;
  newStatus: { id: number; titleKey: string; displayName: string };
  actionType: string;
  remarks: string | null;
  actorId: number;
  actorName: string;
  createdAt: Date;
}

export interface ProductApprovalHistoryResult {
  productId: number;
  history: ProductApprovalHistoryItem[];
}
