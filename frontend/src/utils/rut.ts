/**
 * Validates a Chilean RUT including the check digit (dígito verificador).
 * Accepts formats: 12345678-9, 12.345.678-9, 123456789
 */
export function validateRut(rut: string): boolean {
  const clean = rut.replace(/[.\-\s]/g, "").toUpperCase();
  if (clean.length < 2) return false;
  const body = clean.slice(0, -1);
  const dv = clean.slice(-1);
  if (!/^\d+$/.test(body)) return false;
  let sum = 0;
  let mult = 2;
  for (let i = body.length - 1; i >= 0; i--) {
    sum += parseInt(body[i]) * mult;
    mult = mult === 7 ? 2 : mult + 1;
  }
  const rem = sum % 11;
  const expected = rem === 0 ? "0" : rem === 1 ? "K" : String(11 - rem);
  return dv === expected;
}

export function isRutField(fieldName: string): boolean {
  return /rut/i.test(fieldName);
}
