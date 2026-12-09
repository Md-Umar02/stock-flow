import { Test, TestingModule } from '@nestjs/testing';
import { UserManagementService } from './user-management.service';
import { PrismaService } from '../prisma/prisma.service';
import { ApiLogger } from '../../logger/logger.service';

describe('UserManagementService', () => {
  let service: UserManagementService;
  const prisma = {
    users: {
      findMany: jest.fn(),
    },
  };
  const logger = {
    error: jest.fn(),
  };

  beforeEach(async () => {
    jest.clearAllMocks();
    const module: TestingModule = await Test.createTestingModule({
      providers: [
        UserManagementService,
        { provide: PrismaService, useValue: prisma },
        { provide: ApiLogger, useValue: logger },
      ],
    }).compile();

    service = module.get<UserManagementService>(UserManagementService);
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
    expect(prisma.users.findMany).toHaveBeenCalledWith(
      expect.objectContaining({
        select: expect.not.objectContaining({
          passwordHash: expect.anything(),
        }),
      }),
    );
  });
});
