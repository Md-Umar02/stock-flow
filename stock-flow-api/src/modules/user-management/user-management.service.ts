import { ForbiddenException, Injectable } from '@nestjs/common';
import { Prisma } from '@prisma/client';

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
import { COMMON_MESSAGES, ORDER_BY } from '../common/common.constants';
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

  private async getAdminCompany(
    userId: number,
    db: Pick<Prisma.TransactionClient, 'userTenants'> = this.prisma,
  ) {
    const memberships = await db.userTenants.findMany({
      where: { userId, isActive: true, tenant: { isActive: true } },
      select: { tenant: { select: { id: true, name: true } } },
      take: 2,
    });
    if (memberships.length !== 1) {
      throw new ForbiddenException(
        'User administration requires exactly one active company assignment',
      );
    }
    return memberships[0].tenant;
  }

  async getRoles(adminId: number): Promise<CommonResponseDTO> {
    await this.getAdminCompany(adminId);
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

  async getCompanies(adminId: number): Promise<CommonResponseDTO> {
    const company = await this.getAdminCompany(adminId);
    return {
      status: true,
      message: 'Companies retrieved successfully',
      data: [company],
    };
  }

  async getUsers(adminId: number): Promise<CommonResponseDTO> {
    const company = await this.getAdminCompany(adminId);
    const membership = {
      tenantId: company.id,
      isActive: true,
      tenant: { isActive: true },
    };
    try {
      const users = await this.prisma.users.findMany({
        where: { userTenants: { some: membership } },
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
            where: membership,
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
    } catch {
      this.logger.error(GET_USERS_MESSAGES.FAILURE);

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
    const company = await this.getAdminCompany(loggedInUserId);
    try {
      const {
        employeeId,
        name,
        email,
        phoneNumber,
        roleId,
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

      const temporaryPassword = randomBytes(12).toString('base64url');
      const passwordHash = await bcrypt.hash(temporaryPassword, 12);

      const userDetails = await this.prisma.$transaction(async (tx) => {
        const currentCompany = await this.getAdminCompany(loggedInUserId, tx);
        if (currentCompany.id !== company.id) {
          throw new ForbiddenException(
            'Your company assignment changed. Try again.',
          );
        }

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

        await tx.userTenants.create({
          data: { userId: user.id, tenantId: company.id, isActive: true },
        });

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
          tenantIds: [company.id],
          emailDeliveryStatus,
        },
      };
    } catch (error) {
      if (error instanceof ForbiddenException) throw error;
      if (
        error instanceof Prisma.PrismaClientKnownRequestError &&
        error.code === 'P2002'
      ) {
        const meta = error.meta as
          | {
              target?: unknown;
              driverAdapterError?: {
                cause?: { constraint?: { fields?: unknown } };
              };
            }
          | undefined;
        const fields =
          meta?.target ?? meta?.driverAdapterError?.cause?.constraint?.fields;
        const uniqueFields = Array.isArray(fields) ? fields : [];
        if (
          uniqueFields.includes('employeeid') ||
          uniqueFields.includes('employeeId')
        ) {
          return {
            status: false,
            message: CREATE_USER_MESSAGES.EMPLOYEE_ID_EXISTS,
          };
        }
        if (uniqueFields.includes('email')) {
          return { status: false, message: CREATE_USER_MESSAGES.EMAIL_EXISTS };
        }
      }
      this.logger.error(CREATE_USER_MESSAGES.FAILURE);

      return {
        status: false,
        message: COMMON_MESSAGES.INTERNAL_SERVER_ERROR,
      };
    }
  }
}
