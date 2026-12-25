const storageKey = 'stockflow.activeTenant';

export function getTenantPreference(email: string | null): number | null {
  try {
    const saved = sessionStorage.getItem(storageKey);
    if (!saved || !email) return null;
    const preference: { email?: unknown; tenantId?: unknown } | null = JSON.parse(saved);
    return preference?.email === email && typeof preference.tenantId === 'number'
      ? preference.tenantId
      : null;
  } catch {
    return null;
  }
}

export function saveTenantPreference(email: string, tenantId: number) {
  try {
    sessionStorage.setItem(storageKey, JSON.stringify({ email, tenantId }));
  } catch {
    // Company selection still works when storage is unavailable.
  }
}

export function clearTenantPreference() {
  try {
    sessionStorage.removeItem(storageKey);
  } catch {
    // There is no available preference to clear.
  }
}
