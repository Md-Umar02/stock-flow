export const CATEGORY_MESSAGES = {
  CREATED: 'Category created successfully',
  LISTED: 'Categories retrieved successfully',
  DROPDOWN: 'Active categories retrieved successfully',
  RETRIEVED: 'Category retrieved successfully',
  UPDATED: 'Category updated successfully',
  NAME_EXISTS: 'Category name already exists',
  NOT_FOUND: 'Category not found',
  EMPTY_UPDATE: 'Provide at least one category field to update',
  CREATE_FAILED: 'Failed to create category',
  LIST_FAILED: 'Failed to retrieve categories',
  DROPDOWN_FAILED: 'Failed to retrieve active categories',
  GET_FAILED: 'Failed to retrieve category',
  UPDATE_FAILED: 'Failed to update category',
} as const;

export const CATEGORY_LOG_MESSAGES = {
  CREATE_ERROR: 'Category creation failed',
  LIST_ERROR: 'Category list retrieval failed',
  DROPDOWN_ERROR: 'Category dropdown retrieval failed',
  GET_ERROR: 'Category retrieval failed',
  UPDATE_ERROR: 'Category update failed',
} as const;
