const PIN_KEY = 'afit_app_pin_v1';

export function loadSavedPin(): string {
  try {
    return localStorage.getItem(PIN_KEY) ?? '';
  } catch {
    return '';
  }
}

export function savePin(pin: string): void {
  try {
    const clean = pin.trim();
    if (!clean) {
      localStorage.removeItem(PIN_KEY);
    } else {
      localStorage.setItem(PIN_KEY, clean);
    }
  } catch {
    // noop
  }
}
