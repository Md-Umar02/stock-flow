import { ApiProperty } from '@nestjs/swagger';
import { Type } from 'class-transformer';
import { IsInt, Max, Min } from 'class-validator';

export const MAX_DATABASE_ID = 2147483647;

export class CountryQueryDto {
  @ApiProperty({ minimum: 1 })
  @Type(() => Number)
  @IsInt()
  @Min(1)
  @Max(MAX_DATABASE_ID)
  countryId: number;
}

export class StateQueryDto {
  @ApiProperty({ minimum: 1 })
  @Type(() => Number)
  @IsInt()
  @Min(1)
  @Max(MAX_DATABASE_ID)
  stateId: number;
}

export class LocationOptionDto {
  @ApiProperty()
  id: number;

  @ApiProperty()
  name: string;
}

export class CountryOptionDto extends LocationOptionDto {
  @ApiProperty()
  isoCode: string;
}

export class LocationsResponseDto {
  @ApiProperty()
  status: boolean;

  @ApiProperty()
  message: string;

  @ApiProperty({ type: [LocationOptionDto] })
  data: LocationOptionDto[];
}

export class CountriesResponseDto extends LocationsResponseDto {
  @ApiProperty({ type: [CountryOptionDto] })
  declare data: CountryOptionDto[];
}
