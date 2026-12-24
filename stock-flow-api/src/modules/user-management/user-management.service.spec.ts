import { Test, TestingModule } from '@nestjs/testing';
import * as bcrypt from 'bcrypt';
import { UserManagementService } from './user-management.service';
import { PrismaService } from '../prisma/prisma.service';
import { ApiLogger } from '../../logger/logger.service';
import { CreateUserDto } from './user-management.dto';
import { CREATE_USER_MESSAGES } from './user-management.constant';
import { COMMON_MESSAGES, COMMON_ROLES } from '../common/common.constants';

describe('UserManagementService', () => {
  let service: UserManagementService;
  type CreatedUser = {
    id: number;
    employeeId: string;
    name: string;
    email: string;
    phoneNumber: string | undefined;
    isActive: boolean;
    mustChangePassword: boolean;
  };
  type UserCreateArgs = {
    data: {
      employeeId: string;
      createdBy: number;
      passwordHash: string;
      isActive: boolean;
      mustChangePassword: boolean;
    };
  };
  type UserListQuery = { select: Record<string, unknown> };
  type Role = { id: number; titleKey: string; displayName: string };
  type Tenant = { id: number };
  const asyncMock = <T>() => jest.fn<Promise<T>, unknown[]>();
  const transaction = {
    users: {
      create: jest.fn<Promise<CreatedUser>, [UserCreateArgs]>(),
    },
    userRoles: {
      create: asyncMock<unknown>(),
    },
    userTenants: {
      createMany: asyncMock<unknown>(),
    },
  };
  const prisma = {
    users: {
      findMany: jest.fn<Promise<unknown[]>, [UserListQuery]>(),
      findFirst: asyncMock<{ id: number } | null>(),
    },
    roles: {
      findFirst: asyncMock<Role | null>(),
    },
    tenants: {
      findMany: asyncMock<Tenant[]>(),
    },
    $transaction: jest.fn<
      Promise<unknown>,
      [(tx: typeof transaction) => Promise<unknown>]
    >(),
  };
  const logger = {
    error: jest.fn(),
  };
  const createUserData = (
    overrides: Partial<CreateUserDto> = {},
  ): CreateUserDto => ({
    employeeId: 'EMP002',
    name: 'Priya Sharma',
    email: 'priya@example.com',
    roleId: 2,
    tenantIds: [],
    ...overrides,
  });

  beforeEach(async () => {
    jest.clearAllMocks();
    prisma.users.findFirst.mockResolvedValue(null);
    prisma.roles.findFirst.mockResolvedValue({
      id: 2,
      titleKey: COMMON_ROLES.STAFF,
      displayName: 'Staff',
    });
    prisma.tenants.findMany.mockResolvedValue([]);
    transaction.users.create.mockResolvedValue({
      id: 10,
      employeeId: 'EMP002',
      name: 'Priya Sharma',
      email: 'priya@example.com',
      phoneNumber: undefined,
      isActive: true,
      mustChangePassword: true,
    });
    prisma.$transaction.mockImplementation(
      (callback: (tx: typeof transaction) => Promise<unknown>) =>
        callback(transaction),
    );

    const module: TestingModule = await Test.createTestingModule({
      providers: [
        UserManagementService,
        { provide: PrismaService, useValue: prisma },
        { provide: ApiLogger, useValue: logger },
      ],
    }).compile();

    service = module.get<UserManagementService>(UserManagementService);
  });

  afterEach(() => {
    jest.restoreAllMocks();
  });

  it('should be defined', () => {
    expect(service).toBeDefined();
  });

  it('should return users with their active roles and tenants without credentials', async () => {
    prisma.users.findMany.mockResolvedValue([
      {
        id: 1,
        employeeId: 'EMP001',
        name: 'Arun Kumar',
        email: 'arun@example.com',
        phoneNumber: null,
        isActive: true,
        mustChangePassword: true,
        createdAt: new Date('2026-01-01T00:00:00.000Z'),
        updatedAt: new Date('2026-01-01T00:00:00.000Z'),
        userRoles: [
          { role: { id: 2, titleKey: 'MANAGER', displayName: 'Manager' } },
        ],
        userTenants: [{ tenant: { id: 3, name: 'North' } }],
      },
    ]);

    await expect(service.getUsers()).resolves.toMatchObject({
      status: true,
      data: [
        {
          id: 1,
          name: 'Arun Kumar',
          roles: [{ id: 2, titleKey: 'MANAGER', displayName: 'Manager' }],
          tenants: [{ id: 3, name: 'North' }],
        },
      ],
    });
    const query = prisma.users.findMany.mock.calls[0][0];
    expect(query.select).not.toHaveProperty('passwordHash');
  });

  it('should reject a duplicate employee ID before checking other fields', async () => {
    prisma.users.findFirst.mockResolvedValueOnce({ id: 1 });

    await expect(service.createUser(createUserData(), 99)).resolves.toEqual({
      status: false,
      message: CREATE_USER_MESSAGES.EMPLOYEE_ID_EXISTS,
    });
    expect(prisma.users.findFirst).toHaveBeenCalledTimes(1);
    expect(prisma.roles.findFirst).not.toHaveBeenCalled();
    expect(prisma.$transaction).not.toHaveBeenCalled();
  });

  it('should reject a duplicate email', async () => {
    prisma.users.findFirst
      .mockResolvedValueOnce(null)
      .mockResolvedValueOnce({ id: 1 });

    await expect(service.createUser(createUserData(), 99)).resolves.toEqual({
      status: false,
      message: CREATE_USER_MESSAGES.EMAIL_EXISTS,
    });
    expect(prisma.users.findFirst).toHaveBeenCalledTimes(2);
    expect(prisma.roles.findFirst).not.toHaveBeenCalled();
    expect(prisma.$transaction).not.toHaveBeenCalled();
  });

  it('should reject an invalid role', async () => {
    prisma.roles.findFirst.mockResolvedValue(null);

    await expect(service.createUser(createUserData(), 99)).resolves.toEqual({
      status: false,
      message: CREATE_USER_MESSAGES.INVALID_ROLE,
    });
    expect(prisma.tenants.findMany).not.toHaveBeenCalled();
    expect(prisma.$transaction).not.toHaveBeenCalled();
  });

  it('should reject tenant assignments for non-manager roles', async () => {
    await expect(
      service.createUser(createUserData({ tenantIds: [4] }), 99),
    ).resolves.toEqual({
      status: false,
      message: CREATE_USER_MESSAGES.TENANTS_ONLY_FOR_MANAGERS,
    });
    expect(prisma.tenants.findMany).not.toHaveBeenCalled();
    expect(prisma.$transaction).not.toHaveBeenCalled();
  });

  it('should require at least one tenant for a manager', async () => {
    prisma.roles.findFirst.mockResolvedValue({
      id: 2,
      titleKey: COMMON_ROLES.MANAGER,
      displayName: 'Manager',
    });

    await expect(service.createUser(createUserData(), 99)).resolves.toEqual({
      status: false,
      message: CREATE_USER_MESSAGES.MANAGER_REQUIRES_TENANT,
    });
    expect(prisma.tenants.findMany).not.toHaveBeenCalled();
    expect(prisma.$transaction).not.toHaveBeenCalled();
  });

  it('should reject tenant IDs that do not all belong to active tenants', async () => {
    prisma.roles.findFirst.mockResolvedValue({
      id: 2,
      titleKey: COMMON_ROLES.MANAGER,
      displayName: 'Manager',
    });
    prisma.tenants.findMany.mockResolvedValue([{ id: 4 }]);

    await expect(
      service.createUser(createUserData({ tenantIds: [4, 5] }), 99),
    ).resolves.toEqual({
      status: false,
      message: CREATE_USER_MESSAGES.INVALID_TENANTS,
    });
    expect(prisma.tenants.findMany).toHaveBeenCalledWith(
      expect.objectContaining({
        where: { id: { in: [4, 5] }, isActive: true },
      }),
    );
    expect(prisma.$transaction).not.toHaveBeenCalled();
  });

  it('should create a STAFF user with a hashed temporary password', async () => {
    const response = await service.createUser(createUserData(), 99);
    const responseData: unknown = response.data;

    if (
      typeof responseData !== 'object' ||
      responseData === null ||
      !('temporaryPassword' in responseData) ||
      typeof responseData.temporaryPassword !== 'string'
    ) {
      throw new Error('Expected the response to include a temporary password');
    }

    expect(response).toMatchObject({
      status: true,
      message: CREATE_USER_MESSAGES.SUCCESS,
      data: {
        id: 10,
        role: 'Staff',
        tenantIds: [],
      },
    });
    expect(transaction.users.create).toHaveBeenCalledTimes(1);
    const userData = transaction.users.create.mock.calls[0][0];
    expect(userData.data.employeeId).toBe('EMP002');
    expect(userData.data.createdBy).toBe(99);
    expect(userData.data.isActive).toBe(true);
    expect(userData.data.mustChangePassword).toBe(true);
    expect(userData.data.passwordHash).not.toBe(responseData.temporaryPassword);
    await expect(
      bcrypt.compare(
        responseData.temporaryPassword,
        userData.data.passwordHash,
      ),
    ).resolves.toBe(true);
    expect(transaction.userRoles.create).toHaveBeenCalledWith({
      data: { userId: 10, roleId: 2, isActive: 1 },
    });
    expect(transaction.userTenants.createMany).not.toHaveBeenCalled();
  });

  it('should create manager tenant memberships in the same transaction', async () => {
    prisma.roles.findFirst.mockResolvedValue({
      id: 2,
      titleKey: COMMON_ROLES.MANAGER,
      displayName: 'Manager',
    });
    prisma.tenants.findMany.mockResolvedValue([{ id: 4 }, { id: 5 }]);
    const tenantIds = [4, 5];

    await expect(
      service.createUser(createUserData({ tenantIds, isActive: false }), 99),
    ).resolves.toMatchObject({
      status: true,
      data: {
        role: 'Manager',
        tenantIds,
      },
    });
    expect(transaction.userTenants.createMany).toHaveBeenCalledWith({
      data: [
        { userId: 10, tenantId: 4, isActive: true },
        { userId: 10, tenantId: 5, isActive: true },
      ],
    });
    expect(transaction.users.create).toHaveBeenCalledTimes(1);
    expect(transaction.users.create.mock.calls[0][0].data.isActive).toBe(false);
  });

  it('should return an internal error and log when the transaction fails', async () => {
    prisma.$transaction.mockRejectedValue(new Error('database unavailable'));

    await expect(service.createUser(createUserData(), 99)).resolves.toEqual({
      status: false,
      message: COMMON_MESSAGES.INTERNAL_SERVER_ERROR,
    });
    expect(logger.error).toHaveBeenCalledWith(
      `${CREATE_USER_MESSAGES.FAILURE} database unavailable`,
    );
  });
});
