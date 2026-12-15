/**
 * Normalizes an Indian Captain mobile number to a canonical 10-digit string.
 * Supports 10-digit, +91, 91, 091, 0091, and leading 0 formats with spaces/hyphens.
 * Rejects incomplete (<10) or arbitrary >10-digit numbers.
 */
export function normalizeCaptainPhone(raw: string): string | null {
  const digits = (raw ?? '').replace(/\D/g, '');
  let normalized = digits;

  if (digits.length === 14 && digits.startsWith('0091')) {
    normalized = digits.slice(4);
  } else if (digits.length === 13 && digits.startsWith('091')) {
    normalized = digits.slice(3);
  } else if (digits.length === 12 && digits.startsWith('91')) {
    normalized = digits.slice(2);
  } else if (digits.length === 11 && digits.startsWith('0')) {
    normalized = digits.slice(1);
  }

  return /^\d{10}$/.test(normalized) ? normalized : null;
}

/**
 * Sanitizes raw phone input while keeping partial typing smooth and
 * auto-normalizing +91 / 91 / 091 / 0091 / 0 prefixes once a complete number is entered/pasted.
 */
export function sanitizePhoneInput(raw: string): string {
  const digits = (raw ?? '').replace(/\D/g, '');

  if (digits.length === 14 && digits.startsWith('0091')) {
    return digits.slice(4);
  }
  if (digits.length === 13 && digits.startsWith('091')) {
    return digits.slice(3);
  }
  if (digits.length === 12 && digits.startsWith('91')) {
    return digits.slice(2);
  }
  if (digits.length === 11 && digits.startsWith('0')) {
    return digits.slice(1);
  }

  return digits;
}
