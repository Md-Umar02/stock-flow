import {
  Body,
  Controller,
  Get,
  Param,
  Patch,
  Post,
  Query,
  Req,
  UploadedFile,
  UseGuards,
  UseInterceptors,
} from '@nestjs/common';
import { FileInterceptor } from '@nestjs/platform-express';
import {
  ApiBearerAuth,
  ApiBody,
  ApiConsumes,
  ApiOperation,
  ApiTags,
} from '@nestjs/swagger';
import type { Request } from 'express';
import type { AuthenticatedUser } from '../auth/authenticated-user';
import { RequireRole } from '../auth/jwt-auth.guard';
import { COMMON_ROLES } from '../common/common.constants';
import { CommonResponseDTO } from '../common/common.dto';
import { CurrentTenantId } from '../tenants/current-tenant-id.decorator';
import { SupplierTenantGuard } from '../supplier/supplier-tenant.guard';
import {
  CreateProductDto,
  ProductApprovalRemarksDto,
  ProductIdDto,
  ProductListQueryDto,
  ProductRejectionRemarksDto,
} from './product.dto';
import { ProductService } from './product.service';

type ProductRequest = Request & { user: AuthenticatedUser };

@ApiTags('Products')
@ApiBearerAuth()
@UseGuards(SupplierTenantGuard)
@RequireRole(COMMON_ROLES.STAFF)
@Controller('products')
export class ProductController {
  constructor(private readonly products: ProductService) {}

  @Get()
  @RequireRole(COMMON_ROLES.ADMIN, COMMON_ROLES.MANAGER, COMMON_ROLES.STAFF)
  @ApiOperation({ summary: 'List products for the current company' })
  list(
    @CurrentTenantId() tenantId: number,
    @Req() request: ProductRequest,
    @Query() query: ProductListQueryDto,
  ): Promise<CommonResponseDTO> {
    return this.products.list(tenantId, request.user.id, query);
  }

  @Patch(':id/approve')
  @RequireRole(COMMON_ROLES.MANAGER)
  @ApiOperation({
    summary: 'Approve a pending product and initialize inventory',
  })
  approve(
    @CurrentTenantId() tenantId: number,
    @Param() params: ProductIdDto,
    @Req() request: ProductRequest,
    @Body() body?: ProductApprovalRemarksDto,
  ): Promise<CommonResponseDTO> {
    return this.products.approve(
      tenantId,
      params.id,
      request.user.id,
      body?.remarks,
    );
  }

  @Patch(':id/reject')
  @RequireRole(COMMON_ROLES.MANAGER)
  @ApiOperation({ summary: 'Reject a pending product' })
  reject(
    @CurrentTenantId() tenantId: number,
    @Param() params: ProductIdDto,
    @Req() request: ProductRequest,
    @Body() body: ProductRejectionRemarksDto,
  ): Promise<CommonResponseDTO> {
    return this.products.reject(
      tenantId,
      params.id,
      request.user.id,
      body.remarks,
    );
  }

  @Get(':id/approval-history')
  @RequireRole(COMMON_ROLES.ADMIN, COMMON_ROLES.MANAGER, COMMON_ROLES.STAFF)
  @ApiOperation({ summary: 'Read a product approval history in the company' })
  approvalHistory(
    @CurrentTenantId() tenantId: number,
    @Param() params: ProductIdDto,
  ): Promise<CommonResponseDTO> {
    return this.products.getApprovalHistory(tenantId, params.id);
  }

  @Post()
  @UseInterceptors(FileInterceptor('image'))
  @ApiConsumes('multipart/form-data')
  @ApiOperation({ summary: 'Submit a product for approval' })
  @ApiBody({
    schema: {
      type: 'object',
      required: [
        'productName',
        'categoryId',
        'costPrice',
        'sellingPrice',
        'returnability',
        'hubLocationId',
        'openingStock',
        'reorderLevel',
        'suppliers',
      ],
      properties: {
        productName: { type: 'string', maxLength: 150 },
        description: { type: 'string' },
        categoryId: { type: 'string', example: '4' },
        costPrice: { type: 'string', example: '120.50' },
        sellingPrice: { type: 'string', example: '159.00' },
        returnability: {
          type: 'string',
          enum: ['RETURNABLE', 'NON_RETURNABLE'],
        },
        hubLocationId: { type: 'string', example: '7' },
        openingStock: { type: 'string', example: '25' },
        reorderLevel: { type: 'string', example: '5' },
        suppliers: {
          type: 'string',
          example:
            '[{"supplierId":12,"purchasePrice":125.50,"isPreferred":true}]',
          description: 'JSON array of supplier mapping objects',
        },
        image: { type: 'string', format: 'binary' },
      },
    },
  })
  create(
    @CurrentTenantId() tenantId: number,
    @Req() request: ProductRequest,
    @Body() body: CreateProductDto,
    @UploadedFile() image?: Express.Multer.File,
  ): Promise<CommonResponseDTO> {
    return this.products.create(tenantId, request.user.id, body, image);
  }
}
