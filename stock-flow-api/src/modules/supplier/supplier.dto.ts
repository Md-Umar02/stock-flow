import { ApiProperty, ApiPropertyOptional, PartialType } from '@nestjs/swagger';
import { Transform, Type } from 'class-transformer';
import {
  IsEmail,
  IsBoolean,
  IsInt,
  IsNotEmpty,
  IsOptional,
  IsString,
  Matches,
  Max,
  MaxLength,
  Min,
} from 'class-validator';
import { MAX_DATABASE_ID } from '../locations/location.dto';
import { SUPPLIER_FIELD_LIMITS } from './supplier.constants';

const trim = ({ value }: { value: unknown }) =>
  typeof value === 'string' ? value.trim() : value;

const normalizePhoneNumber = ({ value }: { value: unknown }): unknown => {
  if (typeof value !== 'string') return value;
  const compact = value.trim().replace(/[\s()-]/g, '');
  const withoutPlus = compact.startsWith('+') ? compact.slice(1) : compact;
  const nationalNumber =
    withoutPlus.length === 12 && withoutPlus.startsWith('91')
      ? withoutPlus.slice(2)
      : withoutPlus;
  return nationalNumber.length === 10 ? `91${nationalNumber}` : withoutPlus;
};

export class CreateSupplierDto {
  @ApiProperty({ maxLength: SUPPLIER_FIELD_LIMITS.CODE })
  @Transform(({ value }: { value: unknown }) =>
    typeof value === 'string' ? value.trim().toUpperCase() : value,
  )
  @IsString()
  @IsNotEmpty()
  @MaxLength(SUPPLIER_FIELD_LIMITS.CODE)
  supplierCode!: string;

  @ApiProperty({ maxLength: SUPPLIER_FIELD_LIMITS.NAME })
  @Transform(trim)
  @IsString()
  @IsNotEmpty()
  @MaxLength(SUPPLIER_FIELD_LIMITS.NAME)
  supplierName!: string;

  @ApiPropertyOptional({ maxLength: SUPPLIER_FIELD_LIMITS.CONTACT_PERSON })
  @IsOptional()
  @Transform(trim)
  @IsString()
  @MaxLength(SUPPLIER_FIELD_LIMITS.CONTACT_PERSON)
  contactPerson?: string | null;

  @ApiPropertyOptional({ maxLength: SUPPLIER_FIELD_LIMITS.EMAIL })
  @IsOptional()
  @Transform(trim)
  @IsEmail()
  @MaxLength(SUPPLIER_FIELD_LIMITS.EMAIL)
  email?: string | null;

  @ApiProperty({
    maxLength: SUPPLIER_FIELD_LIMITS.PHONE_NUMBER,
    example: '919876543210',
  })
  @Transform(normalizePhoneNumber)
  @IsString()
  @Matches(/^91[0-9]{10}$/)
  @MaxLength(SUPPLIER_FIELD_LIMITS.PHONE_NUMBER)
  phoneNumber!: string;

  @ApiPropertyOptional({
    maxLength: SUPPLIER_FIELD_LIMITS.GST_NUMBER,
    example: '22AAAAA0000A1Z5',
  })
  @IsOptional()
  @Transform(({ value }: { value: unknown }) =>
    typeof value === 'string' ? value.trim().toUpperCase() : value,
  )
  @IsString()
  @Matches(/^[0-9]{2}[A-Z]{5}[0-9]{4}[A-Z][1-9A-Z]Z[0-9A-Z]$/)
  gstNumber?: string | null;

  @ApiPropertyOptional({ minimum: 1 })
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  @Max(MAX_DATABASE_ID)
  cityId?: number | null;

  @ApiPropertyOptional({ maxLength: SUPPLIER_FIELD_LIMITS.ADDRESS })
  @IsOptional()
  @Transform(trim)
  @IsString()
  @MaxLength(SUPPLIER_FIELD_LIMITS.ADDRESS)
  address?: string | null;

  @ApiPropertyOptional({
    maxLength: SUPPLIER_FIELD_LIMITS.POSTAL_CODE,
    example: '600001',
  })
  @IsOptional()
  @Transform(trim)
  @IsString()
  @Matches(/^[0-9]{6}$/)
  postalCode?: string | null;
}

export class UpdateSupplierDto extends PartialType(CreateSupplierDto, {
  skipNullProperties: false,
}) {}

export class SupplierStatusDto {
  @ApiProperty()
  @IsBoolean()
  isActive!: boolean;
}

export class SupplierIdDto {
  @ApiProperty({ minimum: 1 })
  @Type(() => Number)
  @IsInt()
  @Min(1)
  @Max(MAX_DATABASE_ID)
  id!: number;
}

export interface SupplierDropdownItem {
  id: number;
  supplierCode: string;
  supplierName: string;
}
