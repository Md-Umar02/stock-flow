import { Test, TestingModule } from '@nestjs/testing';
import { INestApplication, ValidationPipe } from '@nestjs/common';
import { JwtService } from '@nestjs/jwt';
import { DocumentBuilder, SwaggerModule } from '@nestjs/swagger';
import * as request from 'supertest';
import { App } from 'supertest/types';
import { AppModule } from '../src/app/app.module';
import { PrismaService } from '../src/modules/prisma/prisma.service';
import { Prisma } from '@prisma/client';

describe('AppController (e2e)', () => {
  let app: INestApplication<App>;
  const previousSecret = process.env.JWT_SECRET;
  const jwtSecret = 'stockflow-test-secret';
  const jwt = new JwtService({ secret: jwtSecret });
  const prisma = {
    users: { findUnique: jest.fn(), findMany: jest.fn() },
    userTenants: { findMany: jest.fn(), findFirst: jest.fn() },
    countries: { findMany: jest.fn(), findFirst: jest.fn() },
    states: { findMany: jest.fn(), findFirst: jest.fn() },
    cities: { findMany: jest.fn(), findFirst: jest.fn() },
    hubLocations: {
      findMany: jest.fn(),
      findUnique: jest.fn(),
      create: jest.fn<
        Promise<{ id: number }>,
        [Prisma.HubLocationsCreateArgs]
      >(),
      update: jest.fn(),
    },
    $transaction: jest.fn(),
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

  const hub = {
    name: ' Chennai Central Hub ',
    code: ' CHN-001 ',
    cityId: 21,
    address: 'Warehouse address',
    postalCode: '600001',
  };

  it('validates location query IDs and returns active Indian location options', async () => {
    const authorization = bearer(2, 'admin');
    prisma.countries.findMany.mockResolvedValue([
      { id: 13, name: 'India', isoCode: 'IN' },
    ]);
    prisma.countries.findFirst.mockResolvedValue({ id: 13 });
    prisma.states.findMany.mockResolvedValue([{ id: 17, name: 'Tamil Nadu' }]);
    prisma.states.findFirst.mockResolvedValue({ id: 17 });
    prisma.cities.findMany.mockResolvedValue([{ id: 21, name: 'Chennai' }]);

    for (const route of [
      'states',
      'states?countryId=0',
      'cities?stateId=1.5',
    ]) {
      await request(app.getHttpServer())
        .get(`/locations/${route}`)
        .set('Authorization', authorization)
        .expect(400);
    }
    await request(app.getHttpServer()).get('/locations/countries').expect(401);
    await request(app.getHttpServer())
      .get('/locations/countries')
      .set('Authorization', authorization)
      .expect(200);
    await request(app.getHttpServer())
      .get('/locations/states?countryId=13')
      .set('Authorization', authorization)
      .expect(200);
    await request(app.getHttpServer())
      .get('/locations/cities?stateId=17')
      .set('Authorization', authorization)
      .expect(200);
    expect(prisma.cities.findMany).toHaveBeenCalledWith(
      expect.objectContaining({
        where: {
          stateId: 17,
          isActive: true,
          state: { isActive: true, country: { isActive: true, isoCode: 'IN' } },
        },
        orderBy: [{ name: 'asc' }, { id: 'asc' }],
      }),
    );
  });

  it.each(['staff', 'manager'])(
    'blocks %s from hub management',
    async (role) => {
      const authorization = bearer(4, role);
      await request(app.getHttpServer())
        .post('/hub-locations')
        .set('Authorization', authorization)
        .send(hub)
        .expect(403);
      await request(app.getHttpServer())
        .get('/hub-locations')
        .set('Authorization', authorization)
        .expect(403);
      expect(prisma.hubLocations.create).not.toHaveBeenCalled();
    },
  );

  it('derives the write tenant and audit user from the authenticated administrator', async () => {
    const authorization = bearer(2, 'admin');
    prisma.userTenants.findMany.mockResolvedValue([{ tenant: { id: 1 } }]);
    prisma.$transaction.mockImplementation(
      (action: (tx: typeof prisma) => unknown) => action(prisma),
    );
    prisma.cities.findFirst.mockResolvedValue({ id: 21 });
    prisma.hubLocations.create.mockResolvedValue({ id: 8 });

    await request(app.getHttpServer())
      .post('/hub-locations')
      .set('Authorization', authorization)
      .set('X-Tenant-Id', '2')
      .send(hub)
      .expect(201);
    expect(prisma.hubLocations.create.mock.calls[0][0]).toMatchObject({
      data: {
        tenantId: 1,
        createdById: 2,
        updatedById: 2,
        name: 'Chennai Central Hub',
        code: 'CHN-001',
      },
    });
    await request(app.getHttpServer())
      .post('/hub-locations')
      .set('Authorization', authorization)
      .send({ ...hub, tenantId: 2 })
      .expect(400);
    await request(app.getHttpServer())
      .post('/hub-locations')
      .set('Authorization', authorization)
      .send({ ...hub, postalCode: 600001 })
      .expect(400);
    await request(app.getHttpServer())
      .post('/hub-locations')
      .set('Authorization', authorization)
      .send({ ...hub, postalCode: '60001a' })
      .expect(400);
    prisma.cities.findFirst.mockResolvedValue(null);
    await request(app.getHttpServer())
      .post('/hub-locations')
      .set('Authorization', authorization)
      .send({ ...hub, cityId: 999 })
      .expect(400);
    expect(prisma.hubLocations.create).toHaveBeenCalledTimes(1);
  });

  it('returns conflict for a duplicate hub code and checks tenant scope for direct reads and writes', async () => {
    const authorization = bearer(3, 'admin');
    prisma.userTenants.findMany.mockResolvedValue([{ tenant: { id: 2 } }]);
    prisma.$transaction.mockImplementation(
      (action: (tx: typeof prisma) => unknown) => action(prisma),
    );
    prisma.cities.findFirst.mockResolvedValue({ id: 21 });
    prisma.hubLocations.create.mockRejectedValue(
      new Prisma.PrismaClientKnownRequestError('Duplicate', {
        code: 'P2002',
        clientVersion: 'test',
      }),
    );
    prisma.hubLocations.findUnique.mockResolvedValue(null);
    prisma.hubLocations.update.mockRejectedValue(
      new Prisma.PrismaClientKnownRequestError('Missing', {
        code: 'P2025',
        clientVersion: 'test',
      }),
    );

    await request(app.getHttpServer())
      .post('/hub-locations')
      .set('Authorization', authorization)
      .send(hub)
      .expect(409);
    await request(app.getHttpServer())
      .get('/hub-locations/8')
      .set('Authorization', authorization)
      .expect(404);
    await request(app.getHttpServer())
      .patch('/hub-locations/8')
      .set('Authorization', authorization)
      .send({ name: 'New name' })
      .expect(404);
    await request(app.getHttpServer())
      .patch('/hub-locations/8/status')
      .set('Authorization', authorization)
      .send({ isActive: false })
      .expect(404);
    expect(prisma.hubLocations.findUnique).toHaveBeenCalledWith(
      expect.objectContaining({ where: { id: 8, tenantId: 2 } }),
    );
    expect(prisma.hubLocations.update.mock.calls).toEqual([
      [
        expect.objectContaining({
          where: { id: 8, tenantId: 2 },
          data: { name: 'New name', updatedById: 3 },
        }),
      ],
      [
        expect.objectContaining({
          where: { id: 8, tenantId: 2 },
          data: { isActive: false, updatedById: 3 },
        }),
      ],
    ]);
  });

  it.each(['admin', 'staff', 'manager'])(
    'allows %s to fetch only active hubs in the authorized company',
    async (role) => {
      const authorization = bearer(4, role);
      prisma.userTenants.findMany.mockResolvedValue([{ tenant: { id: 1 } }]);
      prisma.userTenants.findFirst.mockResolvedValue({ id: 9 });
      prisma.hubLocations.findMany.mockResolvedValue([]);

      await request(app.getHttpServer())
        .get('/hub-locations/dropdown')
        .set('Authorization', authorization)
        .set('X-Tenant-Id', '2')
        .expect(200);
      expect(prisma.hubLocations.findMany).toHaveBeenCalledWith(
        expect.objectContaining({
          where: { tenantId: role === 'manager' ? 2 : 1, isActive: true },
        }),
      );
      if (role === 'manager') {
        prisma.userTenants.findFirst.mockResolvedValue(null);
        await request(app.getHttpServer())
          .get('/hub-locations/dropdown')
          .set('Authorization', authorization)
          .set('X-Tenant-Id', '3')
          .expect(403);
      }
    },
  );

  afterEach(async () => {
    await app.close();
    if (previousSecret === undefined) delete process.env.JWT_SECRET;
    else process.env.JWT_SECRET = previousSecret;
  });
});
