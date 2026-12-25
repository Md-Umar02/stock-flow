export const INDIA_ISO_CODE = 'IN';

export const activeIndia = { isoCode: INDIA_ISO_CODE, isActive: true };
export const activeIndianState = { isActive: true, country: activeIndia };
export const activeIndianCity = { isActive: true, state: activeIndianState };
