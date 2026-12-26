export interface UploadImageInput {
  buffer: Buffer;
  originalFileName: string;
  tenantId: number;
  uploadedById: number;
}

export interface CompressedImage {
  buffer: Buffer;
  mimeType: string;
  fileSize: number;
}

export type ImageValidationResult =
  { isValid: true } | { isValid: false; message: string };

export interface StoredFileMetadata {
  id: number;
  tenantId: number;
  bucketName: string;
  filePath: string;
  originalFileName: string;
  mimeType: string;
  fileSize: number;
  uploadedById: number;
  isActive: boolean;
  createdAt: Date;
  updatedAt: Date;
}
