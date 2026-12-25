import { Controller, Get, Query } from '@nestjs/common';
import {
  ApiBearerAuth,
  ApiNotFoundResponse,
  ApiOkResponse,
  ApiOperation,
  ApiTags,
} from '@nestjs/swagger';
import { RequireRole } from '../auth/jwt-auth.guard';
import { COMMON_ROLES } from '../common/common.constants';
import {
  CountriesResponseDto,
  CountryQueryDto,
  LocationsResponseDto,
  StateQueryDto,
} from './location.dto';
import { LocationService } from './location.service';

@ApiTags('Locations')
@ApiBearerAuth()
@RequireRole(COMMON_ROLES.ADMIN, COMMON_ROLES.STAFF, COMMON_ROLES.MANAGER)
@Controller('locations')
export class LocationController {
  constructor(private readonly locations: LocationService) {}

  @Get('countries')
  @ApiOperation({ summary: 'List active Indian countries' })
  @ApiOkResponse({ type: CountriesResponseDto })
  countries(): Promise<CountriesResponseDto> {
    return this.locations.getCountries();
  }

  @Get('states')
  @ApiOperation({ summary: 'List active states and union territories' })
  @ApiOkResponse({ type: LocationsResponseDto })
  @ApiNotFoundResponse({ description: 'Active Indian country not found' })
  states(@Query() query: CountryQueryDto): Promise<LocationsResponseDto> {
    return this.locations.getStates(query.countryId);
  }

  @Get('cities')
  @ApiOperation({ summary: 'List active cities in an Indian state' })
  @ApiOkResponse({ type: LocationsResponseDto })
  @ApiNotFoundResponse({ description: 'Active Indian state not found' })
  cities(@Query() query: StateQueryDto): Promise<LocationsResponseDto> {
    return this.locations.getCities(query.stateId);
  }
}
