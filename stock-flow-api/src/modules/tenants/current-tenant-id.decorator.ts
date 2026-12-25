import {
  createParamDecorator,
  InternalServerErrorException,
} from '@nestjs/common';
import type { ExecutionContext } from '@nestjs/common';
import { validatedTenantId } from './tenant-context.guard';
import type { TenantRequest } from './tenant-context.guard';

export const CurrentTenantId = createParamDecorator(
  (_, context: ExecutionContext): number => {
    const tenantId = context.switchToHttp().getRequest<TenantRequest>()[
      validatedTenantId
    ];
    if (tenantId === undefined) {
      throw new InternalServerErrorException('Tenant context was not resolved');
    }
    return tenantId;
  },
);
