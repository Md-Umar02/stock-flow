import { Injectable } from '@nestjs/common';

import { randomBytes } from 'crypto';
import * as bcrypt from 'bcrypt';

import { CreateUserDto } from './user-management.dto';
import { CommonResponseDTO } from '../common/common.dto';
import {
  CREATE_USER_EMAIL_MESSAGES,
  CREATE_USER_MESSAGES,
  GET_USERS_MESSAGES,
} from './user-management.constant';
import { PrismaService } from '../prisma/prisma.service';
import {
  COMMON_MESSAGES,
  COMMON_ROLES,
  ORDER_BY,
} from '../common/common.constants';
import { ApiLogger } from '../../logger/logger.service';
import { EmailService } from '../email/email.service';
import type { EmailDeliveryStatus } from '../email/interfaces/email-options.interface';

@Injectable()
export class UserManagementService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly logger: ApiLogger,
    private readonly emailService: EmailService,
  ) {}

  async getRoles(): Promise<CommonResponseDTO> {
    const roles = await this.prisma.roles.findMany({
      select: { id: true, titleKey: true, displayName: true },
      orderBy: { displayName: 'asc' },
    });
    return {
      status: true,
      message: 'Roles retrieved successfully',
      data: roles,
    };
  }

  async getCompanies(): Promise<CommonResponseDTO> {
    const companies = await this.prisma.tenants.findMany({
      where: { isActive: true },
      select: { id: true, name: true },
      orderBy: { name: 'asc' },
    });
    return {
      status: true,
      message: 'Companies retrieved successfully',
      data: companies,
    };
  }

  async getUsers(): Promise<CommonResponseDTO> {
    try {
      const users = await this.prisma.users.findMany({
        select: {
          id: true,
          employeeId: true,
          name: true,
          email: true,
          phoneNumber: true,
          isActive: true,
          mustChangePassword: true,
          createdAt: true,
          updatedAt: true,
          userRoles: {
            where: { isActive: 1 },
            select: {
              role: {
                select: {
                  id: true,
                  titleKey: true,
                  displayName: true,
                },
              },
            },
          },
          userTenants: {
            where: { isActive: true },
            select: {
              tenant: {
                select: {
                  id: true,
                  name: true,
                },
              },
            },
          },
        },
        orderBy: {
          id: ORDER_BY.DESC,
        },
      });

      return {
        status: true,
        message: GET_USERS_MESSAGES.SUCCESS,
        data: users.map(({ userRoles, userTenants, ...user }) => ({
          ...user,
          roles: userRoles.map(({ role }) => role),
          tenants: userTenants.map(({ tenant }) => tenant),
        })),
      };
    } catch (error: unknown) {
      const errorMessage =
        error instanceof Error ? error.message : String(error);
      this.logger.error(`${GET_USERS_MESSAGES.FAILURE} ${errorMessage}`);

      return {
        status: false,
        message: COMMON_MESSAGES.INTERNAL_SERVER_ERROR,
      };
    }
  }

  async createUser(
    data: CreateUserDto,
    loggedInUserId: number,
  ): Promise<CommonResponseDTO> {
    try {
      const {
        employeeId,
        name,
        email,
        phoneNumber,
        roleId,
        tenantIds,
        isActive = true,
      } = data;

      // Step 1: Check whether employee ID already exists
      const existingEmployee = await this.prisma.users.findFirst({
        where: {
          employeeId,
        },
        select: {
          id: true,
        },
      });

      if (existingEmployee) {
        return {
          status: false,
          message: CREATE_USER_MESSAGES.EMPLOYEE_ID_EXISTS,
        };
      }

      // Step 2: Check whether email already exists
      const existingEmail = await this.prisma.users.findFirst({
        where: {
          email,
        },
        select: {
          id: true,
        },
      });

      if (existingEmail) {
        return {
          status: false,
          message: CREATE_USER_MESSAGES.EMAIL_EXISTS,
        };
      }

      // Step 3: Validate the selected role
      const roleDetails = await this.prisma.roles.findFirst({
        where: {
          id: roleId,
        },
        select: {
          id: true,
          titleKey: true,
          displayName: true,
        },
      });

      if (!roleDetails) {
        return {
          status: false,
          message: CREATE_USER_MESSAGES.INVALID_ROLE,
        };
      }

      // Step 4: Validate tenant assignment
      const isManager = roleDetails.titleKey === COMMON_ROLES.MANAGER;

      if (!isManager && tenantIds.length > 0) {
        return {
          status: false,
          message: CREATE_USER_MESSAGES.TENANTS_ONLY_FOR_MANAGERS,
        };
      }

      if (isManager && tenantIds.length === 0) {
        return {
          status: false,
          message: CREATE_USER_MESSAGES.MANAGER_REQUIRES_TENANT,
        };
      }

      // Step 5: Validate that all selected tenants exist and are active
      if (tenantIds.length > 0) {
        const tenantDetails = await this.prisma.tenants.findMany({
          where: {
            id: {
              in: tenantIds,
            },
            isActive: true,
          },
          select: {
            id: true,
          },
        });

        if (tenantDetails.length !== tenantIds.length) {
          return {
            status: false,
            message: CREATE_USER_MESSAGES.INVALID_TENANTS,
          };
        }
      }

      // Step 6: Generate temporary password
      const temporaryPassword = randomBytes(12).toString('base64url');

      // Step 7: Hash the password
      const passwordHash = await bcrypt.hash(temporaryPassword, 12);

      // Step 8: Perform all database writes in one transaction
      const userDetails = await this.prisma.$transaction(async (tx) => {
        const user = await tx.users.create({
          data: {
            employeeId,
            name,
            email,
            phoneNumber,
            passwordHash,
            isActive,
            mustChangePassword: true,
            createdBy: loggedInUserId,
          },
          select: {
            id: true,
            employeeId: true,
            name: true,
            email: true,
            phoneNumber: true,
            isActive: true,
            mustChangePassword: true,
          },
        });

        // Create user-role relationship
        await tx.userRoles.create({
          data: {
            userId: user.id,
            roleId,
            isActive: 1,
          },
        });

        // Create tenant memberships for MANAGER
        if (isManager) {
          await tx.userTenants.createMany({
            data: tenantIds.map((tenantId) => ({
              userId: user.id,
              tenantId,
              isActive: true,
            })),
          });
        }

        return user;
      });

      // Submit email only after the transaction has committed.
      let emailDeliveryStatus: EmailDeliveryStatus = 'FAILED';
      try {
        const delivery = await this.emailService.sendWelcomeEmail({
          name: userDetails.name,
          email: userDetails.email,
          temporaryPassword,
          role: roleDetails.displayName,
        });
        emailDeliveryStatus = delivery.status;
      } catch {
        this.logger.error('Unexpected onboarding email failure');
      }

      return {
        status: true,
        message: CREATE_USER_EMAIL_MESSAGES[emailDeliveryStatus],
        data: {
          ...userDetails,
          role: roleDetails.displayName,
          tenantIds: isManager ? tenantIds : [],
          emailDeliveryStatus,
        },
      };

    } catch (error: any) {
      this.logger.error(`${CREATE_USER_MESSAGES.FAILURE} ${error.message}`)

      return {
        status: false,
        message: COMMON_MESSAGES.INTERNAL_SERVER_ERROR,
      };
    }
  }
}
