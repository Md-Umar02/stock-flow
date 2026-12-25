import { Test, TestingModule } from '@nestjs/testing';
import { INestApplication, ValidationPipe } from '@nestjs/common';
import { JwtService } from '@nestjs/jwt';
import { DocumentBuilder, SwaggerModule } from '@nestjs/swagger';
import * as request from 'supertest';
import { App } from 'supertest/types';
import { AppModule } from '../src/app/app.module';
import { PrismaService } from '../src/modules/prisma/prisma.service';

describe('AppController (e2e)', () => {
  let app: INestApplication<App>;
  const previousSecret = process.env.JWT_SECRET;
  const jwtSecret = 'stockflow-test-secret';
  const jwt = new JwtService({ secret: jwtSecret });
  const prisma = {
    users: { findUnique: jest.fn(), findMany: jest.fn() },
    userTenants: { findMany: jest.fn() },
  };

  function bearer(id: number, titleKey: string, mustChangePassword = false) {
    prisma.users.findUnique.mockResolvedValue({
      id,
      email: 'user@example.invalid',
      isActive: true,
      mustChangePassword,
      passwordChangedAt: null,
      userRoles: [{ role: { titleKey } }],
    });
    return `Bearer ${jwt.sign({ sub: id, mustChangePassword, passwordChangedAt: null })}`;
  }

  beforeEach(async () => {
    jest.resetAllMocks();
    process.env.JWT_SECRET = jwtSecret;
    const moduleFixture: TestingModule = await Test.createTestingModule({
      imports: [AppModule],
    })
      .overrideProvider(PrismaService)
      .useValue(prisma)
      .compile();

    app = moduleFixture.createNestApplication();
    app.useGlobalPipes(
      new ValidationPipe({
        whitelist: true,
        transform: true,
        forbidNonWhitelisted: true,
      }),
    );
    await app.init();
  });

  it('rejects unauthenticated GET /', () => {
    return request(app.getHttpServer()).get('/').expect(401);
  });

  it('advertises bearer authentication for fetching users', () => {
    const config = new DocumentBuilder().addBearerAuth().build();
    const document = SwaggerModule.createDocument(app, config);

    expect(document.paths['/user-management/fetch'].get?.security).toEqual([
      { bearer: [] },
    ]);
  });

  it.each(['fetch', 'roles', 'companies'])(
    'requires ADMIN for GET %s',
    async (route) => {
      await request(app.getHttpServer())
        .get(`/user-management/${route}`)
        .expect(401);
      await request(app.getHttpServer())
        .get(`/user-management/${route}`)
        .set('Authorization', bearer(6, 'manager'))
        .expect(403);
      expect(prisma.userTenants.findMany).not.toHaveBeenCalled();
    },
  );

  it('blocks user management until an ADMIN changes their temporary password', async () => {
    await request(app.getHttpServer())
      .get('/user-management/fetch')
      .set('Authorization', bearer(2, 'admin', true))
      .expect(403);
    expect(prisma.userTenants.findMany).not.toHaveBeenCalled();
  });

  it('uses the authenticated ADMIN assignment even if a manager tenant header is supplied', async () => {
    const company = { id: 1, name: 'Company A' };
    prisma.userTenants.findMany.mockResolvedValue([{ tenant: company }]);
    prisma.users.findMany.mockResolvedValue([]);
    const authorization = bearer(2, 'admin');

    await request(app.getHttpServer())
      .get('/user-management/fetch')
      .set('Authorization', authorization)
      .set('X-Tenant-Id', '2')
      .expect(200, {
        status: true,
        message: 'Users retrieved successfully',
        data: [],
      });
    expect(prisma.users.findMany).toHaveBeenCalledWith(
      expect.objectContaining({
        where: {
          userTenants: {
            some: { tenantId: 1, isActive: true, tenant: { isActive: true } },
          },
        },
      }),
    );
  });

  it.each([{ tenantIds: [2] }, { tenantId: 2 }])(
    'rejects client-selected companies on create (%j)',
    async (tenantInput) => {
      await request(app.getHttpServer())
        .post('/user-management/save')
        .set('Authorization', bearer(2, 'admin'))
        .send({
          employeeId: 'EMP-1',
          name: 'New user',
          email: 'new@example.invalid',
          roleId: 3,
          ...tenantInput,
        })
        .expect(400);
      expect(prisma.userTenants.findMany).not.toHaveBeenCalled();
    },
  );

  afterEach(async () => {
    await app.close();
    if (previousSecret === undefined) delete process.env.JWT_SECRET;
    else process.env.JWT_SECRET = previousSecret;
  });
});
