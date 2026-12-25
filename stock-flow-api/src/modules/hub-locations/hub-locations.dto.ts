import { ApiProperty, ApiPropertyOptional, PartialType } from '@nestjs/swagger';
import { Transform, Type } from 'class-transformer';
import {
  IsBoolean,
  IsEnum,
  IsInt,
  IsNotEmpty,
  IsString,
  Matches,
  Max,
  MaxLength,
  Min,
  ValidateIf,
} from 'class-validator';
import { ORDER_BY } from '../common/common.constants';
import { MAX_DATABASE_ID } from '../locations/location.dto';

const trim = ({ value }: { value: unknown }) =>
  typeof value === 'string' ? value.trim() : value;
const optional = (_: unknown, value: unknown) => value !== undefined;

export enum HubSortField {
  Code = 'code',
  Name = 'name',
  Country = 'country',
  State = 'state',
  City = 'city',
  Address = 'address',
  PostalCode = 'postalCode',
  Status = 'isActive',
  CreatedAt = 'createdAt',
}

export class HubStatusDto {
  @ApiProperty()
  @IsBoolean()
  isActive: boolean;
}

export class CreateHubLocationDto {
  @ApiProperty({ maxLength: 150 })
  @Transform(trim)
  @IsString()
  @IsNotEmpty()
  @MaxLength(150)
  name: string;

  @ApiProperty({ maxLength: 50 })
  @Transform(trim)
  @IsString()
  @IsNotEmpty()
  @MaxLength(50)
  code: string;

  @ApiProperty({ minimum: 1 })
  @IsInt()
  @Min(1)
  @Max(MAX_DATABASE_ID)
  cityId: number;

  @ApiProperty({ maxLength: 500 })
  @Transform(trim)
  @IsString()
  @IsNotEmpty()
  @MaxLength(500)
  address: string;

  @ApiProperty({ example: '600001', pattern: '^[0-9]{6}$' })
  @IsString()
  @Matches(/^[0-9]{6}$/, { message: 'postalCode must be a six-digit PIN code' })
  postalCode: string;

  @ApiPropertyOptional({ default: true })
  @ValidateIf(optional)
  @IsBoolean()
  isActive?: boolean;
}

export class UpdateHubLocationDto extends PartialType(CreateHubLocationDto, {
  skipNullProperties: false,
}) {}

export class HubIdDto {
  @ApiProperty({ minimum: 1 })
  @Type(() => Number)
  @IsInt()
  @Min(1)
  @Max(MAX_DATABASE_ID)
  id: number;
}

export class ListHubLocationsDto {
  @ApiPropertyOptional({ minimum: 1, default: 1 })
  @Type(() => Number)
  @IsInt()
  @Min(1)
  @Max(Math.floor(MAX_DATABASE_ID / 100))
  page = 1;

  @ApiPropertyOptional({ minimum: 1, maximum: 100, default: 10 })
  @Type(() => Number)
  @IsInt()
  @Min(1)
  @Max(100)
  pageSize = 10;

  @ApiPropertyOptional({ maxLength: 150 })
  @ValidateIf(optional)
  @Transform(trim)
  @IsString()
  @MaxLength(150)
  name?: string;

  @ApiPropertyOptional({ maxLength: 50 })
  @ValidateIf(optional)
  @Transform(trim)
  @IsString()
  @MaxLength(50)
  code?: string;

  @ApiPropertyOptional({ minimum: 1 })
  @ValidateIf(optional)
  @Type(() => Number)
  @IsInt()
  @Min(1)
  @Max(MAX_DATABASE_ID)
  stateId?: number;

  @ApiPropertyOptional({ minimum: 1 })
  @ValidateIf(optional)
  @Type(() => Number)
  @IsInt()
  @Min(1)
  @Max(MAX_DATABASE_ID)
  cityId?: number;

  @ApiPropertyOptional({ type: Boolean })
  @ValidateIf(optional)
  @Transform(({ value }: { value: unknown }) =>
    value === 'true' ? true : value === 'false' ? false : value,
  )
  @IsBoolean()
  isActive?: boolean;

  @ApiPropertyOptional({ enum: HubSortField, default: HubSortField.CreatedAt })
  @IsEnum(HubSortField)
  sortBy = HubSortField.CreatedAt;

  @ApiPropertyOptional({ enum: ORDER_BY, default: ORDER_BY.DESC })
  @IsEnum(ORDER_BY)
  sortDirection = ORDER_BY.DESC;
}
