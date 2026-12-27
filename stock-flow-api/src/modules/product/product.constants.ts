export const PRODUCT_SKU_PREFIX = 'PRD-';
export const PRODUCT_SKU_MAX_ATTEMPTS = 5;

export const PRODUCT_FIELD_LIMITS = {
  PRODUCT_NAME: 150,
  SUPPLIER_SKU: 100,
  PRICE_MAX: 9_999_999_999.99,
  INTEGER_MAX: 2_147_483_647,
} as const;

export const PRODUCT_STATUS_KEYS = {
  PENDING: 'PENDING',
  APPROVED: 'APPROVED',
  REJECTED: 'REJECTED',
} as const;

export const PRODUCT_MESSAGES = {
  CREATED: 'Product submitted for approval',
  LISTED: 'Products retrieved successfully',
  APPROVED: 'Product approved successfully',
  REJECTED: 'Product rejected successfully',
  APPROVAL_HISTORY_RETRIEVED: 'Product approval history retrieved successfully',
  INVALID_CATEGORY: 'Select an active category',
  INVALID_HUB: 'Select an active hub in your company',
  INVALID_SUPPLIERS: 'Select active suppliers in your company',
  DUPLICATE_SUPPLIERS: 'A supplier may only be selected once',
  TOO_MANY_PREFERRED_SUPPLIERS:
    'Only one supplier may be preferred for a product',
  INVALID_PRODUCT_DETAILS: 'Product details are invalid',
  PENDING_STATUS_UNAVAILABLE: 'Product approval status is unavailable',
  SKU_GENERATION_FAILED: 'Unable to generate a unique product SKU',
  IMAGE_UPLOAD_FAILED: 'Unable to upload product image',
  CREATE_FAILED: 'Unable to create product',
  LIST_FAILED: 'Unable to retrieve products',
  APPROVAL_NOT_FOUND: 'Product not found in the authorized company',
  PRODUCT_INACTIVE: 'An inactive product cannot be approved',
  PRODUCT_NOT_PENDING: 'Only a pending product can be approved or rejected',
  APPROVAL_STATUS_UNAVAILABLE: 'Product approval status is unavailable',
  INVALID_APPROVAL_DEPENDENCIES:
    'Product category, hub, or active supplier requirements are not satisfied',
  INVALID_REQUESTED_STOCK: 'Product opening stock details are invalid',
  INVENTORY_ALREADY_INITIALIZED:
    'Inventory has already been initialized for this product',
  APPROVAL_FAILED: 'Unable to approve product',
  REJECTION_FAILED: 'Unable to reject product',
  APPROVAL_HISTORY_FAILED: 'Unable to retrieve product approval history',
  REJECTION_REMARKS_REQUIRED: 'A rejection reason is required',
} as const;

export const PRODUCT_LOG_MESSAGES = {
  CREATE_ERROR: 'Product creation failed',
  IMAGE_CLEANUP_ERROR: 'Product image compensation cleanup failed',
  LIST_ERROR: 'Product listing failed',
  SIGNED_URLS_ERROR: 'Product image signed URL retrieval failed',
  APPROVAL_ERROR: 'Product approval failed',
  REJECTION_ERROR: 'Product rejection failed',
  APPROVAL_HISTORY_ERROR: 'Product approval history retrieval failed',
} as const;

export const PRODUCT_STOCK_MESSAGES = {
  OPENING_STOCK_RECORDED: 'Opening stock recorded on product approval',
} as const;
