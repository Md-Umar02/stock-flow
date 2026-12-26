export const SUPPLIER_MESSAGES = {
  CREATED: 'Supplier created successfully',
  LISTED: 'Suppliers retrieved successfully',
  DROPDOWN: 'Active suppliers retrieved successfully',
  RETRIEVED: 'Supplier retrieved successfully',
  UPDATED: 'Supplier updated successfully',
  STATUS_UPDATED: 'Supplier status updated successfully',
  NOT_FOUND: 'Supplier not found',
  CODE_EXISTS: 'Supplier code already exists in this company',
  INVALID_CITY: 'Select an active city in India',
  EMPTY_UPDATE: 'Provide at least one supplier field to update',
  CREATE_FAILED: 'Unable to create supplier',
  LIST_FAILED: 'Unable to retrieve suppliers',
  DROPDOWN_FAILED: 'Unable to retrieve active suppliers',
  GET_FAILED: 'Unable to retrieve supplier',
  UPDATE_FAILED: 'Unable to update supplier',
  STATUS_UPDATE_FAILED: 'Unable to update supplier status',
} as const;

export const SUPPLIER_LOG_MESSAGES = {
  CREATE_ERROR: 'Supplier creation failed',
  LIST_ERROR: 'Supplier listing failed',
  DROPDOWN_ERROR: 'Supplier dropdown retrieval failed',
  GET_ERROR: 'Supplier retrieval failed',
  UPDATE_ERROR: 'Supplier update failed',
  STATUS_UPDATE_ERROR: 'Supplier status update failed',
} as const;

export const SUPPLIER_FIELD_LIMITS = {
  CODE: 50,
  NAME: 150,
  CONTACT_PERSON: 150,
  EMAIL: 150,
  PHONE_NUMBER: 12,
  GST_NUMBER: 15,
  ADDRESS: 500,
  POSTAL_CODE: 6,
} as const;
