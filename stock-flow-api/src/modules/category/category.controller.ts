import {
  Body,
  Controller,
  Get,
  Header,
  Param,
  Patch,
  Post,
  Query,
  Req,
} from '@nestjs/common';
import { ApiBearerAuth, ApiOperation, ApiTags } from '@nestjs/swagger';
import type { Request } from 'express';
import type { AuthenticatedUser } from '../auth/authenticated-user';
import { RequireRole } from '../auth/jwt-auth.guard';
import { COMMON_ROLES } from '../common/common.constants';
import { CommonResponseDTO } from '../common/common.dto';
import { CategoryService } from './category.service';
import {
  CategoryIdDto,
  CategoryStatusDto,
  CreateCategoryDto,
  ListCategoriesDto,
  UpdateCategoryDto,
} from './category.dto';

type CategoryRequest = Request & { user: AuthenticatedUser };
@ApiTags('Categories')
@ApiBearerAuth()
@RequireRole(COMMON_ROLES.ADMIN)
@Controller(['categories', 'category'])
export class CategoryController {
  constructor(private readonly categoryService: CategoryService) {}

  @Post()
  @ApiOperation({ summary: 'Create a shared category' })
  async createCategory(
    @Req() request: CategoryRequest,
    @Body() body: CreateCategoryDto,
  ): Promise<CommonResponseDTO> {
    return await this.categoryService.create(request.user.id, body);
  }

  @Get('list')
  @Header('Cache-Control', 'no-store')
  async getCategory(
    @Query() query: ListCategoriesDto,
  ): Promise<CommonResponseDTO> {
    return await this.categoryService.list(query);
  }

  @Get('dropdown')
  @Header('Cache-Control', 'no-store')
  @RequireRole(COMMON_ROLES.ADMIN, COMMON_ROLES.MANAGER, COMMON_ROLES.STAFF)
  async dropdown(): Promise<CommonResponseDTO> {
    return await this.categoryService.dropdown();
  }

  @Get(':id')
  @Header('Cache-Control', 'no-store')
  async get(@Param() params: CategoryIdDto): Promise<CommonResponseDTO> {
    return await this.categoryService.get(params.id);
  }

  @Patch(':id')
  async update(
    @Param() params: CategoryIdDto,
    @Req() request: CategoryRequest,
    @Body() body: UpdateCategoryDto,
  ): Promise<CommonResponseDTO> {
    return await this.categoryService.update(
      params.id,
      request.user.id,
      body,
    );
  }

  @Patch(':id/status')
  async status(
    @Param() params: CategoryIdDto,
    @Req() request: CategoryRequest,
    @Body() body: CategoryStatusDto,
  ): Promise<CommonResponseDTO> {
    return await this.categoryService.status(
      params.id,
      request.user.id,
      body.isActive,
    );
  }
}
