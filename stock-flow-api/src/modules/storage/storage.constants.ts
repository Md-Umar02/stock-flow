export const STORAGE_LIMITS = {
  MAX_INPUT_FILE_SIZE_BYTES: 5 * 1024 * 1024,
  MAX_IMAGE_PIXELS: 40_000_000,
  MAX_OUTPUT_FILE_SIZE_BYTES: 5 * 1024 * 1024,
  MAX_IMAGE_WIDTH: 1200,
  MAX_IMAGE_HEIGHT: 1200,
  WEBP_QUALITY: 80,
  SIGNED_URL_EXPIRY_SECONDS: 300,
  ORIGINAL_FILE_NAME_MAX_LENGTH: 255,
} as const;

export const SUPPORTED_IMAGE_FORMATS = ['jpeg', 'png', 'webp'] as const;
export const WEBP_MIME_TYPE = 'image/webp';

export const STORAGE_MESSAGES = {
  UPLOADED: 'Image uploaded successfully',
  SIGNED_URL_CREATED: 'Signed URL generated successfully',
  INVALID_FILE: 'The file must be a valid JPEG, PNG, or WebP image',
  FILE_TOO_LARGE: 'The image exceeds the maximum allowed file size',
  IMAGE_TOO_LARGE: 'The image dimensions exceed the maximum allowed size',
  OUTPUT_TOO_LARGE:
    'The compressed image exceeds the maximum allowed file size',
  FILE_NOT_FOUND: 'File not found',
  TENANT_ACCESS_DENIED: 'You do not have access to this company',
  UPLOAD_FAILED: 'Failed to upload image',
  METADATA_FAILED: 'Failed to save image metadata',
  SIGNED_URL_FAILED: 'Failed to generate signed URL',
} as const;

export const STORAGE_LOG_MESSAGES = {
  UPLOAD_FAILED: 'Supabase image upload failed',
  METADATA_FAILED: 'Image metadata creation failed after storage upload',
  CLEANUP_FAILED:
    'Uploaded image cleanup failed after metadata creation failure',
  PRODUCT_COMPENSATION_FAILED: 'Cleanup failed after product creation failure',
  PRODUCT_COMPENSATION_SKIPPED:
    'Cleanup skipped because the upload is already referenced by a product',
  TENANT_ACCESS_CHECK_FAILED: 'Storage tenant authorization check failed',
  SIGNED_URL_FAILED: 'Supabase signed URL generation failed',
  BATCH_SIGNED_URL_FAILED: 'Supabase batch signed URL generation failed',
  BATCH_SIGNED_URL_ITEM_FAILED: 'Supabase signed URL failed for one file',
  CONFIGURATION_FAILED: 'Supabase Storage configuration is invalid',
} as const;
