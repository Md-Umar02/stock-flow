export const CREATE_USER_MESSAGES = {
  EMPLOYEE_ID_EXISTS: 'Employee ID already exists',
  EMAIL_EXISTS: 'Email already exists',
  INVALID_ROLE: 'Invalid role',
  FAILURE: 'Failed to create user',
} as const;

export const CREATE_USER_EMAIL_MESSAGES = {
  ACCEPTED:
    'User created successfully. Welcome email accepted by the email service.',
  FAILED: 'User created successfully, but credential email delivery failed.',
  SKIPPED: 'User created successfully. Credential email delivery is disabled.',
} as const;

export const GET_USERS_MESSAGES = {
  SUCCESS: 'Users retrieved successfully',
  FAILURE: 'Failed to retrieve users',
} as const;
