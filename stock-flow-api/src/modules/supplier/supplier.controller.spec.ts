import { Reflector } from '@nestjs/core';
import { COMMON_ROLES } from '../common/common.constants';
import { SupplierController } from './supplier.controller';

describe('SupplierController role requirements', () => {
  const reflector = new Reflector();
  const metadataKey = 'stockflow:required-role';

  type ControllerHandler = (...args: never[]) => unknown;
  type SupplierMethod =
    'create' | 'list' | 'update' | 'status' | 'get' | 'dropdown';

  function controllerHandler(method: SupplierMethod): ControllerHandler {
    const handler: unknown = Object.getOwnPropertyDescriptor(
      SupplierController.prototype,
      method,
    )?.value;
    if (typeof handler !== 'function') {
      throw new Error(`Supplier controller method ${method} was not found`);
    }
    return handler as ControllerHandler;
  }

  function rolesFor(handler: ControllerHandler): string[] | undefined {
    return reflector.getAllAndOverride<string[]>(metadataKey, [
      handler,
      SupplierController,
    ]);
  }

  it('restricts supplier creation, listing, updates, and status changes to ADMIN', () => {
    expect(rolesFor(controllerHandler('create'))).toEqual([COMMON_ROLES.ADMIN]);
    expect(rolesFor(controllerHandler('list'))).toEqual([COMMON_ROLES.ADMIN]);
    expect(rolesFor(controllerHandler('update'))).toEqual([COMMON_ROLES.ADMIN]);
    expect(rolesFor(controllerHandler('status'))).toEqual([COMMON_ROLES.ADMIN]);
  });

  it('allows ADMIN, MANAGER, and STAFF to read one supplier and use dropdowns', () => {
    const readRoles = [
      COMMON_ROLES.ADMIN,
      COMMON_ROLES.MANAGER,
      COMMON_ROLES.STAFF,
    ];
    expect(rolesFor(controllerHandler('get'))).toEqual(readRoles);
    expect(rolesFor(controllerHandler('dropdown'))).toEqual(readRoles);
  });
});
