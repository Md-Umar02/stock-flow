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
    };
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

    prisma = {
      fileUploads: {
        create: jest.fn<Promise<unknown>, [unknown]>(),
        findFirst: jest.fn<Promise<unknown>, [unknown]>(),
      },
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
});
