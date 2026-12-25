import { Test, TestingModule } from '@nestjs/testing';
import type { Request } from 'express';
import type { AuthenticatedUser } from '../auth/authenticated-user';
import { UserManagementController } from './user-management.controller';
import { UserManagementService } from './user-management.service';

describe('UserManagementController', () => {
  let controller: UserManagementController;
  const userManagementService = {
    getUsers: jest.fn(),
  };

  beforeEach(async () => {
    jest.clearAllMocks();
    const module: TestingModule = await Test.createTestingModule({
      controllers: [UserManagementController],
      providers: [
        {
          provide: UserManagementService,
          useValue: userManagementService,
        },
      ],
    }).compile();

    controller = module.get<UserManagementController>(UserManagementController);
  });

  it('should be defined', () => {
    expect(controller).toBeDefined();
  });

  it('should return the users from the service', async () => {
    const response = {
      status: true,
      message: 'Users retrieved successfully',
      data: [],
    };
    userManagementService.getUsers.mockResolvedValue(response);

    const request = { user: { id: 7 } } as Request & {
      user: AuthenticatedUser;
    };
    await expect(controller.getUsers(request)).resolves.toBe(response);
    expect(userManagementService.getUsers).toHaveBeenCalledWith(7);
  });
});
