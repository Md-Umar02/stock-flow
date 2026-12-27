import { createRequire } from 'module';
import { randomUUID } from 'crypto';
import { Injectable } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { createClient } from '@supabase/supabase-js';
import { ApiLogger } from '../../logger/logger.service';
import { CommonResponseDTO } from '../common/common.dto';
import { PrismaService } from '../prisma/prisma.service';
import {
  STORAGE_LIMITS,
  STORAGE_LOG_MESSAGES,
  STORAGE_MESSAGES,
  SUPPORTED_IMAGE_FORMATS,
  WEBP_MIME_TYPE,
} from './storage.constants';
import type {
  CompressedImage,
  ImageValidationResult,
  StoredFileMetadata,
  UploadImageInput,
} from './storage.dto';

const sharp = createRequire(__filename)(
  'sharp',
) as typeof import('sharp').default;

function getErrorTrace(error: unknown): string | undefined {
  return error instanceof Error ? error.stack : undefined;
}

function normalizeOriginalFileName(originalFileName: string): string {
  const normalized = originalFileName
    .replace(/\\/g, '/')
    .split('/')
    .pop()
    ?.split('')
    .filter((character) => {
      const code = character.charCodeAt(0);
      return code >= 0x20 && code !== 0x7f;
    })
    .join('')
    .trim()
    .slice(0, STORAGE_LIMITS.ORIGINAL_FILE_NAME_MAX_LENGTH);
  return normalized || 'image';
}

@Injectable()
export class StorageService {
  private readonly supabase: ReturnType<typeof createClient>;
  private readonly bucketName: string;

  constructor(
    private readonly config: ConfigService,
    private readonly prisma: PrismaService,
    private readonly logger: ApiLogger,
  ) {
    const supabaseUrl = this.config.get<string>('SUPABASE_URL')?.trim();
    const secretKey = this.config.get<string>('SUPABASE_SECRET_KEY')?.trim();
    const bucketName = this.config
      .get<string>('SUPABASE_STORAGE_BUCKET')
      ?.trim();

    if (!supabaseUrl || !secretKey || !bucketName) {
      this.logger.error(STORAGE_LOG_MESSAGES.CONFIGURATION_FAILED);
      throw new Error(
        'SUPABASE_URL, SUPABASE_SECRET_KEY, and SUPABASE_STORAGE_BUCKET are required',
      );
    }

    let parsedUrl: URL;
    try {
      parsedUrl = new URL(supabaseUrl);
    } catch {
      this.logger.error(STORAGE_LOG_MESSAGES.CONFIGURATION_FAILED);
      throw new Error('SUPABASE_URL must be an absolute URL');
    }

    if (
      (parsedUrl.protocol !== 'https:' &&
        !(
          parsedUrl.protocol === 'http:' &&
          ['localhost', '127.0.0.1', '[::1]'].includes(parsedUrl.hostname)
        )) ||
      parsedUrl.username ||
      parsedUrl.password
    ) {
      this.logger.error(STORAGE_LOG_MESSAGES.CONFIGURATION_FAILED);
      throw new Error(
        'SUPABASE_URL must be an HTTP or HTTPS URL without credentials',
      );
    }

    this.bucketName = bucketName;
    this.supabase = createClient(supabaseUrl, secretKey, {
      auth: {
        autoRefreshToken: false,
        detectSessionInUrl: false,
        persistSession: false,
      },
    });
  }

  async validateImageFile(buffer: Buffer): Promise<ImageValidationResult> {
    if (!Buffer.isBuffer(buffer) || buffer.length === 0) {
      return { isValid: false, message: STORAGE_MESSAGES.INVALID_FILE };
    }
    if (buffer.length > STORAGE_LIMITS.MAX_INPUT_FILE_SIZE_BYTES) {
      return { isValid: false, message: STORAGE_MESSAGES.FILE_TOO_LARGE };
    }

    try {
      const metadata = await sharp(buffer, {
        failOn: 'error',
        limitInputPixels: STORAGE_LIMITS.MAX_IMAGE_PIXELS,
      }).metadata();

      if (
        !metadata.format ||
        !SUPPORTED_IMAGE_FORMATS.some((format) => format === metadata.format) ||
        !metadata.width ||
        !metadata.height ||
        (metadata.pages !== undefined && metadata.pages > 1)
      ) {
        return { isValid: false, message: STORAGE_MESSAGES.INVALID_FILE };
      }

      if (metadata.width * metadata.height > STORAGE_LIMITS.MAX_IMAGE_PIXELS) {
        return { isValid: false, message: STORAGE_MESSAGES.IMAGE_TOO_LARGE };
      }

      return { isValid: true };
    } catch {
      return { isValid: false, message: STORAGE_MESSAGES.INVALID_FILE };
    }
  }

  async compressImage(buffer: Buffer): Promise<CompressedImage> {
    const result = await sharp(buffer, {
      failOn: 'error',
      limitInputPixels: STORAGE_LIMITS.MAX_IMAGE_PIXELS,
    })
      .rotate()
      .resize({
        width: STORAGE_LIMITS.MAX_IMAGE_WIDTH,
        height: STORAGE_LIMITS.MAX_IMAGE_HEIGHT,
        fit: 'inside',
        withoutEnlargement: true,
      })
      .webp({ quality: STORAGE_LIMITS.WEBP_QUALITY })
      .toBuffer();

    return {
      buffer: result,
      mimeType: WEBP_MIME_TYPE,
      fileSize: result.length,
    };
  }

  generateFilePath(tenantId: number): string {
    if (!Number.isSafeInteger(tenantId) || tenantId < 1) {
      throw new Error('Tenant ID must be a positive integer');
    }
    return `${tenantId}/${randomUUID()}.webp`;
  }

  private async hasActiveTenantMembership(
    userId: number,
    tenantId: number,
  ): Promise<boolean> {
    const membership = await this.prisma.userTenants.findFirst({
      where: {
        userId,
        tenantId,
        isActive: true,
        user: { isActive: true },
        tenant: { isActive: true },
      },
      select: { id: true },
    });
    return membership !== null;
  }

  async uploadImage(input: UploadImageInput): Promise<CommonResponseDTO> {
    try {
      if (
        !(await this.hasActiveTenantMembership(
          input.uploadedById,
          input.tenantId,
        ))
      ) {
        return {
          status: false,
          message: STORAGE_MESSAGES.TENANT_ACCESS_DENIED,
        };
      }
    } catch (error: unknown) {
      this.logger.error(
        STORAGE_LOG_MESSAGES.TENANT_ACCESS_CHECK_FAILED,
        getErrorTrace(error),
      );
      return { status: false, message: STORAGE_MESSAGES.UPLOAD_FAILED };
    }

    const validation = await this.validateImageFile(input.buffer);
    if (validation.isValid === false) {
      return { status: false, message: validation.message };
    }

    let compressedImage: CompressedImage;
    try {
      compressedImage = await this.compressImage(input.buffer);
    } catch (error: unknown) {
      this.logger.error(
        STORAGE_LOG_MESSAGES.UPLOAD_FAILED,
        getErrorTrace(error),
      );
      return { status: false, message: STORAGE_MESSAGES.INVALID_FILE };
    }

    if (compressedImage.fileSize > STORAGE_LIMITS.MAX_OUTPUT_FILE_SIZE_BYTES) {
      return { status: false, message: STORAGE_MESSAGES.OUTPUT_TOO_LARGE };
    }

    const filePath = this.generateFilePath(input.tenantId);
    try {
      const { data, error } = await this.supabase.storage
        .from(this.bucketName)
        .upload(filePath, compressedImage.buffer, {
          contentType: compressedImage.mimeType,
          upsert: false,
        });
      if (error || data?.path !== filePath) {
        this.logger.error(STORAGE_LOG_MESSAGES.UPLOAD_FAILED);
        return { status: false, message: STORAGE_MESSAGES.UPLOAD_FAILED };
      }
    } catch (error: unknown) {
      this.logger.error(
        STORAGE_LOG_MESSAGES.UPLOAD_FAILED,
        getErrorTrace(error),
      );
      return { status: false, message: STORAGE_MESSAGES.UPLOAD_FAILED };
    }

    try {
      const data = await this.prisma.fileUploads.create({
        data: {
          tenantId: input.tenantId,
          bucketName: this.bucketName,
          filePath,
          originalFileName: normalizeOriginalFileName(input.originalFileName),
          mimeType: compressedImage.mimeType,
          fileSize: compressedImage.fileSize,
          uploadedById: input.uploadedById,
        },
        select: {
          id: true,
          tenantId: true,
          bucketName: true,
          filePath: true,
          originalFileName: true,
          mimeType: true,
          fileSize: true,
          uploadedById: true,
          isActive: true,
          createdAt: true,
          updatedAt: true,
        },
      });
      return {
        status: true,
        message: STORAGE_MESSAGES.UPLOADED,
        data: data satisfies StoredFileMetadata,
      };
    } catch (error: unknown) {
      this.logger.error(
        STORAGE_LOG_MESSAGES.METADATA_FAILED,
        getErrorTrace(error),
      );
      try {
        const { error: cleanupError } = await this.supabase.storage
          .from(this.bucketName)
          .remove([filePath]);
        if (cleanupError) {
          this.logger.error(STORAGE_LOG_MESSAGES.CLEANUP_FAILED, filePath);
        }
      } catch (cleanupError: unknown) {
        const cleanupTrace = getErrorTrace(cleanupError);
        this.logger.error(
          STORAGE_LOG_MESSAGES.CLEANUP_FAILED,
          cleanupTrace ? `${filePath}\n${cleanupTrace}` : filePath,
        );
      }
      return { status: false, message: STORAGE_MESSAGES.METADATA_FAILED };
    }
  }

  async getFileSignedUrl(
    fileId: number,
    tenantId: number,
    userId: number,
  ): Promise<CommonResponseDTO> {
    try {
      if (!(await this.hasActiveTenantMembership(userId, tenantId))) {
        return { status: false, message: STORAGE_MESSAGES.FILE_NOT_FOUND };
      }

      const file = await this.prisma.fileUploads.findFirst({
        where: { id: fileId, tenantId, isActive: true },
        select: { bucketName: true, filePath: true },
      });
      if (!file) {
        return { status: false, message: STORAGE_MESSAGES.FILE_NOT_FOUND };
      }

      const { data, error } = await this.supabase.storage
        .from(file.bucketName)
        .createSignedUrl(
          file.filePath,
          STORAGE_LIMITS.SIGNED_URL_EXPIRY_SECONDS,
        );
      if (error || !data?.signedUrl) {
        this.logger.error(STORAGE_LOG_MESSAGES.SIGNED_URL_FAILED);
        return { status: false, message: STORAGE_MESSAGES.SIGNED_URL_FAILED };
      }

      return {
        status: true,
        message: STORAGE_MESSAGES.SIGNED_URL_CREATED,
        data: { signedUrl: data.signedUrl },
      };
    } catch (error: unknown) {
      this.logger.error(
        STORAGE_LOG_MESSAGES.SIGNED_URL_FAILED,
        getErrorTrace(error),
      );
      return { status: false, message: STORAGE_MESSAGES.SIGNED_URL_FAILED };
    }
  }

  async getFileSignedUrls(
    fileIds: number[],
    tenantId: number,
    userId: number,
  ): Promise<Map<number, string | null>> {
    const uniqueFileIds = [...new Set(fileIds)];
    const signedUrls = new Map<number, string | null>(
      uniqueFileIds.map((fileId) => [fileId, null]),
    );
    if (uniqueFileIds.length === 0) return signedUrls;

    try {
      if (!(await this.hasActiveTenantMembership(userId, tenantId))) {
        return signedUrls;
      }

      const files = await this.prisma.fileUploads.findMany({
        where: {
          id: { in: uniqueFileIds },
          tenantId,
          isActive: true,
        },
        select: { id: true, bucketName: true, filePath: true },
      });
      const filesByBucket = new Map<
        string,
        { id: number; bucketName: string; filePath: string }[]
      >();
      for (const file of files) {
        const bucketFiles = filesByBucket.get(file.bucketName) ?? [];
        bucketFiles.push(file);
        filesByBucket.set(file.bucketName, bucketFiles);
      }

      for (const [bucketName, bucketFiles] of filesByBucket) {
        try {
          const { data, error } = await this.supabase.storage
            .from(bucketName)
            .createSignedUrls(
              bucketFiles.map(({ filePath }) => filePath),
              STORAGE_LIMITS.SIGNED_URL_EXPIRY_SECONDS,
            );
          if (error || !data) {
            this.logger.error(
              `${STORAGE_LOG_MESSAGES.BATCH_SIGNED_URL_FAILED} (tenantId: ${tenantId})`,
              getErrorTrace(error),
            );
            continue;
          }

          const resultsByPath = new Map<string, (typeof data)[number]>();
          for (const result of data) {
            if (typeof result.path === 'string') {
              resultsByPath.set(result.path, result);
            }
          }
          for (const file of bucketFiles) {
            const result = resultsByPath.get(file.filePath);
            if (!result || result.error || !result.signedUrl) {
              this.logger.error(
                `${STORAGE_LOG_MESSAGES.BATCH_SIGNED_URL_ITEM_FAILED} (fileId: ${file.id}, tenantId: ${tenantId})`,
                result?.error ?? undefined,
              );
              continue;
            }
            signedUrls.set(file.id, result.signedUrl);
          }
        } catch (error: unknown) {
          this.logger.error(
            `${STORAGE_LOG_MESSAGES.BATCH_SIGNED_URL_FAILED} (tenantId: ${tenantId})`,
            getErrorTrace(error),
          );
        }
      }
    } catch (error: unknown) {
      this.logger.error(
        `${STORAGE_LOG_MESSAGES.BATCH_SIGNED_URL_FAILED} (tenantId: ${tenantId})`,
        getErrorTrace(error),
      );
    }

    return signedUrls;
  }

  async cleanupUnattachedProductImage(
    fileId: number,
    tenantId: number,
  ): Promise<boolean> {
    try {
      const file = await this.prisma.fileUploads.findFirst({
        where: { id: fileId, tenantId },
        select: { id: true, bucketName: true, filePath: true },
      });
      if (!file) return true;

      const productReference = await this.prisma.products.findFirst({
        where: { tenantId, imageId: file.id },
        select: { id: true },
      });
      if (productReference) {
        this.logger.error(
          `${STORAGE_LOG_MESSAGES.PRODUCT_COMPENSATION_SKIPPED} (fileId: ${fileId}, tenantId: ${tenantId})`,
        );
        return false;
      }

      const { error } = await this.supabase.storage
        .from(file.bucketName)
        .remove([file.filePath]);
      if (error) throw error;

      await this.prisma.fileUploads.delete({
        where: { id: file.id, tenantId },
        select: { id: true },
      });
      return true;
    } catch (error: unknown) {
      const trace = getErrorTrace(error);
      this.logger.error(
        `${STORAGE_LOG_MESSAGES.PRODUCT_COMPENSATION_FAILED} (fileId: ${fileId}, tenantId: ${tenantId})`,
        trace,
      );
      return false;
    }
  }
}
