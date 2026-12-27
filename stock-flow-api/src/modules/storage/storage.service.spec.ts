import { createRequire } from 'module';
import { ConfigService } from '@nestjs/config';
import { createClient, type SupabaseClient } from '@supabase/supabase-js';
import { ApiLogger } from '../../logger/logger.service';
import { PrismaService } from '../prisma/prisma.service';
import { StorageService } from './storage.service';
import { STORAGE_LIMITS } from './storage.constants';
import type { UploadImageInput } from './storage.dto';

const sharp = createRequire(__filename)(
  'sharp',
) as typeof import('sharp').default;

jest.mock('@supabase/supabase-js', () => ({ createClient: jest.fn() }));

type StorageBucket = ReturnType<SupabaseClient['storage']['from']>;

const createMock = createClient as jest.MockedFunction<typeof createClient>;
const bucket = {
  upload: jest.fn<
    ReturnType<StorageBucket['upload']>,
    Parameters<StorageBucket['upload']>
  >(),
  createSignedUrl: jest.fn<
    ReturnType<StorageBucket['createSignedUrl']>,
    Parameters<StorageBucket['createSignedUrl']>
  >(),
  createSignedUrls: jest.fn<
    ReturnType<StorageBucket['createSignedUrls']>,
    Parameters<StorageBucket['createSignedUrls']>
  >(),
  remove: jest.fn<
    ReturnType<StorageBucket['remove']>,
    Parameters<StorageBucket['remove']>
  >(),
};
const supabaseClient = {
  storage: { from: jest.fn(() => bucket) },
} as unknown as SupabaseClient;

const imageInput = (buffer: Buffer): UploadImageInput => ({
  buffer,
  originalFileName: 'product-photo.png',
  tenantId: 7,
  uploadedById: 12,
});

async function createPng(width = 16, height = 12): Promise<Buffer> {
  return sharp({
    create: {
      width,
      height,
      channels: 3,
      background: { r: 45, g: 90, b: 135 },
    },
  })
    .png()
    .toBuffer();
}

describe('StorageService', () => {
  let service: StorageService;
  let prisma: {
    fileUploads: {
      create: jest.Mock<Promise<unknown>, [unknown]>;
      findFirst: jest.Mock<Promise<unknown>, [unknown]>;
      findMany: jest.Mock<Promise<unknown[]>, [unknown]>;
      delete: jest.Mock<Promise<unknown>, [unknown]>;
    };
    products: { findFirst: jest.Mock<Promise<unknown>, [unknown]> };
    userTenants: { findFirst: jest.Mock<Promise<unknown>, [unknown]> };
  };
  let logger: { error: jest.Mock<void, [string, string?]> };

  beforeEach(() => {
    jest.clearAllMocks();
    createMock.mockReturnValue(supabaseClient as never);
    bucket.upload.mockImplementation((filePath) =>
      Promise.resolve({
        data: {
          id: 'object-id',
          path: filePath,
          fullPath: `stockflow-files/${filePath}`,
        },
        error: null,
      }),
    );
    bucket.remove.mockResolvedValue({ data: [], error: null });
    bucket.createSignedUrl.mockResolvedValue({
      data: {
        signedUrl: 'https://storage.example/signed',
      },
      error: null,
    });
    bucket.createSignedUrls.mockResolvedValue({
      data: [],
      error: null,
    });

    prisma = {
      fileUploads: {
        create: jest.fn<Promise<unknown>, [unknown]>(),
        findFirst: jest.fn<Promise<unknown>, [unknown]>(),
        findMany: jest.fn<Promise<unknown[]>, [unknown]>(),
        delete: jest.fn<Promise<unknown>, [unknown]>(),
      },
      products: { findFirst: jest.fn<Promise<unknown>, [unknown]>() },
      userTenants: {
        findFirst: jest
          .fn<Promise<unknown>, [unknown]>()
          .mockResolvedValue({ id: 5 }),
      },
    };
    logger = { error: jest.fn<void, [string, string?]>() };

    service = new StorageService(
      new ConfigService({
        SUPABASE_URL: 'https://example.supabase.co',
        SUPABASE_SECRET_KEY: 'test-secret',
        SUPABASE_STORAGE_BUCKET: 'stockflow-files',
      }),
      prisma as unknown as PrismaService,
      logger as unknown as ApiLogger,
    );
  });

  it('validates and uploads an image, then stores compressed metadata', async () => {
    const source = await createPng();
    prisma.fileUploads.create.mockResolvedValue({
      id: 22,
      tenantId: 7,
      bucketName: 'stockflow-files',
      filePath: '7/file.webp',
      originalFileName: 'product-photo.png',
      mimeType: 'image/webp',
      fileSize: 42,
      uploadedById: 12,
      isActive: true,
      createdAt: new Date(),
      updatedAt: new Date(),
    });

    const response = await service.uploadImage(imageInput(source));

    expect(response.status).toBe(true);
    expect(bucket.upload).toHaveBeenCalledWith(
      expect.stringMatching(/^7\/[0-9a-f-]+\.webp$/),
      expect.any(Buffer),
      { contentType: 'image/webp', upsert: false },
    );
    expect(prisma.fileUploads.create).toHaveBeenCalledTimes(1);
    expect(prisma.fileUploads.create.mock.calls[0]?.[0]).toMatchObject({
      data: { tenantId: 7, uploadedById: 12, mimeType: 'image/webp' },
    });
  });

  it('rejects unsupported image content', async () => {
    const response = await service.uploadImage(
      imageInput(Buffer.from('not an image')),
    );

    expect(response.status).toBe(false);
    expect(bucket.upload).not.toHaveBeenCalled();
  });

  it('rejects images over the input size limit', async () => {
    const oversized = Buffer.alloc(
      STORAGE_LIMITS.MAX_INPUT_FILE_SIZE_BYTES + 1,
    );

    const response = await service.uploadImage(imageInput(oversized));

    expect(response.status).toBe(false);
    expect(bucket.upload).not.toHaveBeenCalled();
  });

  it('rejects empty files and corrupted image data', async () => {
    expect((await service.validateImageFile(Buffer.alloc(0))).isValid).toBe(
      false,
    );
    const corruptedResponse = await service.uploadImage(
      imageInput(Buffer.from([0x89, 0x50, 0x4e, 0x47])),
    );
    expect(corruptedResponse.status).toBe(false);
  });

  it('compresses images to WebP within the configured dimensions', async () => {
    const source = await createPng(1600, 900);

    const compressed = await service.compressImage(source);
    const metadata = await sharp(compressed.buffer).metadata();

    expect(compressed.mimeType).toBe('image/webp');
    expect(compressed.fileSize).toBe(compressed.buffer.length);
    expect(metadata.width).toBeLessThanOrEqual(STORAGE_LIMITS.MAX_IMAGE_WIDTH);
    expect(metadata.height).toBeLessThanOrEqual(
      STORAGE_LIMITS.MAX_IMAGE_HEIGHT,
    );
  });

  it('generates unique tenant-scoped paths', () => {
    const first = service.generateFilePath(7);
    const second = service.generateFilePath(7);

    expect(first).toMatch(/^7\/[0-9a-f-]+\.webp$/);
    expect(second).not.toBe(first);
  });

  it('rejects uploads when the uploader has no active tenant membership', async () => {
    prisma.userTenants.findFirst.mockResolvedValue(null);

    const response = await service.uploadImage(imageInput(await createPng()));

    expect(response.status).toBe(false);
    expect(bucket.upload).not.toHaveBeenCalled();
    expect(prisma.fileUploads.create).not.toHaveBeenCalled();
  });

  it('returns an error when Supabase upload fails', async () => {
    bucket.upload.mockResolvedValueOnce({
      data: null,
      error: new Error('upload failed') as never,
    });

    const response = await service.uploadImage(imageInput(await createPng()));

    expect(response.status).toBe(false);
    expect(prisma.fileUploads.create).not.toHaveBeenCalled();
  });

  it('removes the object when metadata creation fails', async () => {
    prisma.fileUploads.create.mockRejectedValue(
      new Error('database unavailable'),
    );

    const response = await service.uploadImage(imageInput(await createPng()));

    expect(response.status).toBe(false);
    expect(bucket.remove).toHaveBeenCalledWith([
      expect.stringMatching(/^7\/[0-9a-f-]+\.webp$/),
    ]);
  });

  it('logs when metadata failure cleanup also fails', async () => {
    prisma.fileUploads.create.mockRejectedValue(
      new Error('database unavailable'),
    );
    bucket.remove.mockResolvedValueOnce({
      data: null,
      error: new Error('remove failed') as never,
    });

    const response = await service.uploadImage(imageInput(await createPng()));

    expect(response.status).toBe(false);
    expect(logger.error).toHaveBeenCalledTimes(2);
  });

  it('generates a signed URL for an active file in the requested tenant', async () => {
    prisma.fileUploads.findFirst.mockResolvedValue({
      bucketName: 'stockflow-files',
      filePath: '7/file.webp',
    });

    const response = await service.getFileSignedUrl(22, 7, 12);

    expect(response.status).toBe(true);
    expect(prisma.fileUploads.findFirst).toHaveBeenCalledWith({
      where: { id: 22, tenantId: 7, isActive: true },
      select: { bucketName: true, filePath: true },
    });
    expect(bucket.createSignedUrl).toHaveBeenCalledWith(
      '7/file.webp',
      STORAGE_LIMITS.SIGNED_URL_EXPIRY_SECONDS,
    );
  });

  it('rejects missing, inactive, and cross-tenant files', async () => {
    prisma.fileUploads.findFirst.mockResolvedValue(null);

    const response = await service.getFileSignedUrl(22, 8, 99);

    expect(response.status).toBe(false);
    expect(bucket.createSignedUrl).not.toHaveBeenCalled();
  });

  it('rejects signed URL requests without an active tenant membership', async () => {
    prisma.userTenants.findFirst.mockResolvedValue(null);

    const response = await service.getFileSignedUrl(22, 7, 99);

    expect(response.status).toBe(false);
    expect(prisma.fileUploads.findFirst).not.toHaveBeenCalled();
  });

  it('returns a safe error when signed URL generation fails', async () => {
    prisma.fileUploads.findFirst.mockResolvedValue({
      bucketName: 'stockflow-files',
      filePath: '7/file.webp',
    });
    bucket.createSignedUrl.mockResolvedValueOnce({
      data: null,
      error: new Error('signing failed') as never,
    });

    const response = await service.getFileSignedUrl(22, 7, 12);

    expect(response.status).toBe(false);
    expect(response.message).not.toContain('signing failed');
  });

  it('batch signs only active same-tenant files and deduplicates file IDs', async () => {
    prisma.fileUploads.findMany.mockResolvedValue([
      { id: 22, bucketName: 'stockflow-files', filePath: '7/one.webp' },
      { id: 23, bucketName: 'stockflow-files', filePath: '7/two.webp' },
    ]);
    bucket.createSignedUrls.mockResolvedValue({
      data: [
        {
          path: '7/one.webp',
          signedUrl: 'https://storage.example/one',
          error: null,
        },
        {
          path: '7/two.webp',
          signedUrl: 'https://storage.example/two',
          error: null,
        },
      ],
      error: null,
    } as never);

    const result = await service.getFileSignedUrls([22, 23, 22, 24], 7, 12);

    expect(result).toEqual(
      new Map([
        [22, 'https://storage.example/one'],
        [23, 'https://storage.example/two'],
        [24, null],
      ]),
    );
    expect(prisma.fileUploads.findMany).toHaveBeenCalledWith({
      where: { id: { in: [22, 23, 24] }, tenantId: 7, isActive: true },
      select: { id: true, bucketName: true, filePath: true },
    });
    expect(bucket.createSignedUrls).toHaveBeenCalledWith(
      ['7/one.webp', '7/two.webp'],
      STORAGE_LIMITS.SIGNED_URL_EXPIRY_SECONDS,
    );
  });

  it('keeps individual batch signing failures null and logs them', async () => {
    prisma.fileUploads.findMany.mockResolvedValue([
      { id: 22, bucketName: 'stockflow-files', filePath: '7/one.webp' },
      { id: 23, bucketName: 'stockflow-files', filePath: '7/two.webp' },
    ]);
    bucket.createSignedUrls.mockResolvedValue({
      data: [
        {
          path: '7/one.webp',
          signedUrl: 'https://storage.example/one',
          error: null,
        },
        {
          path: '7/two.webp',
          signedUrl: null,
          error: new Error('no access') as never,
        },
      ],
      error: null,
    } as never);

    const result = await service.getFileSignedUrls([22, 23], 7, 12);

    expect(result.get(22)).toBe('https://storage.example/one');
    expect(result.get(23)).toBeNull();
    expect(logger.error).toHaveBeenCalledTimes(1);
  });

  it('removes only an unreferenced upload owned by the requested tenant', async () => {
    prisma.fileUploads.findFirst.mockResolvedValue({
      id: 22,
      bucketName: 'stockflow-files',
      filePath: '7/file.webp',
    });
    prisma.products.findFirst.mockResolvedValue(null);
    prisma.fileUploads.delete.mockResolvedValue({ id: 22 });

    await expect(service.cleanupUnattachedProductImage(22, 7)).resolves.toBe(
      true,
    );

    expect(prisma.fileUploads.findFirst).toHaveBeenCalledWith({
      where: { id: 22, tenantId: 7 },
      select: { id: true, bucketName: true, filePath: true },
    });
    expect(prisma.products.findFirst).toHaveBeenCalledWith({
      where: { tenantId: 7, imageId: 22 },
      select: { id: true },
    });
    expect(bucket.remove).toHaveBeenCalledWith(['7/file.webp']);
    expect(prisma.fileUploads.delete).toHaveBeenCalledWith({
      where: { id: 22, tenantId: 7 },
      select: { id: true },
    });
  });

  it('preserves a file that already has a product reference', async () => {
    prisma.fileUploads.findFirst.mockResolvedValue({
      id: 22,
      bucketName: 'stockflow-files',
      filePath: '7/file.webp',
    });
    prisma.products.findFirst.mockResolvedValue({ id: 8 });

    await expect(service.cleanupUnattachedProductImage(22, 7)).resolves.toBe(
      false,
    );

    expect(bucket.remove).not.toHaveBeenCalled();
    expect(prisma.fileUploads.delete).not.toHaveBeenCalled();
    expect(logger.error).toHaveBeenCalledTimes(1);
  });

  it('logs failed product image compensation cleanup', async () => {
    prisma.fileUploads.findFirst.mockResolvedValue({
      id: 22,
      bucketName: 'stockflow-files',
      filePath: '7/file.webp',
    });
    prisma.products.findFirst.mockResolvedValue(null);
    bucket.remove.mockResolvedValueOnce({
      data: null,
      error: new Error('remove failed') as never,
    });

    await expect(service.cleanupUnattachedProductImage(22, 7)).resolves.toBe(
      false,
    );

    expect(prisma.fileUploads.delete).not.toHaveBeenCalled();
    expect(logger.error).toHaveBeenCalledTimes(1);
  });
});
