import { ApiProperty, ApiPropertyOptional, PartialType } from '@nestjs/swagger';
import { Transform, Type } from 'class-transformer';
import {
  IsBoolean,
  IsEnum,
  IsInt,
  IsNotEmpty,
  IsOptional,
  IsString,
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

export enum CategorySortField {
  Name = 'name',
  Status = 'isActive',
  CreatedAt = 'createdAt',
  UpdatedAt = 'updatedAt',
}

export class CreateCategoryDto {
  @ApiProperty({ maxLength: 100 })
  @Transform(trim)
  @IsString()
  @IsNotEmpty()
  @MaxLength(100)
  name!: string;

  @ApiPropertyOptional({ maxLength: 191 })
  @IsOptional()
  @Transform(trim)
  @IsString()
  @MaxLength(191)
  description?: string;

  @ApiPropertyOptional({ default: true })
  @ValidateIf(optional)
  @IsBoolean()
  isActive?: boolean;
}

export class UpdateCategoryDto extends PartialType(CreateCategoryDto, {
  skipNullProperties: false,
}) {}

export class CategoryStatusDto {
  @ApiProperty()
  @IsBoolean()
  isActive!: boolean;
}

export class CategoryIdDto {
  @ApiProperty({ minimum: 1 })
  @Type(() => Number)
  @IsInt()
  @Min(1)
  @Max(MAX_DATABASE_ID)
  id!: number;
}

export class ListCategoriesDto {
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

  @ApiPropertyOptional({ maxLength: 100 })
  @ValidateIf(optional)
  @Transform(trim)
  @IsString()
  @MaxLength(100)
  search?: string;

  @ApiPropertyOptional({ type: Boolean })
  @ValidateIf(optional)
  @Transform(({ value }: { value: unknown }) =>
    value === 'true' ? true : value === 'false' ? false : value,
  )
  @IsBoolean()
  isActive?: boolean;

  @ApiPropertyOptional({ enum: CategorySortField, default: CategorySortField.CreatedAt })
  @IsEnum(CategorySortField)
  sortBy = CategorySortField.CreatedAt;

  @ApiPropertyOptional({ enum: ORDER_BY, default: ORDER_BY.DESC })
  @IsEnum(ORDER_BY)
  sortDirection = ORDER_BY.DESC;
}
