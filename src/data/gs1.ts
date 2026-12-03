// GS1 helpers (pure). Demo GTINs use the GS1 restricted-circulation prefix 02x: NOT registered GTINs.

/** GS1 mod-10 check digit for the given digits (without check digit). */
export function gs1CheckDigit(body: string): number {
  if (!/^\d+$/.test(body)) throw new Error('digits only');
  let sum = 0;
  // weights 3,1,3,1... starting from the rightmost digit of the body
  for (let i = 0; i < body.length; i++) {
    const d = Number(body[body.length - 1 - i]);
    sum += d * (i % 2 === 0 ? 3 : 1);
  }
  return (10 - (sum % 10)) % 10;
}

export function isValidGtin(gtin: string): boolean {
  if (!/^\d{8}$|^\d{12,14}$/.test(gtin)) return false;
  return gs1CheckDigit(gtin.slice(0, -1)) === Number(gtin.slice(-1));
}

export function makeGtin14(body13: string): string {
  if (body13.length !== 13) throw new Error('GTIN-14 body must be 13 digits');
  return body13 + gs1CheckDigit(body13);
}

/** GS1 Digital Link path for a batch: /01/{gtin}/10/{lot} */
export function digitalLinkPath(gtin: string, lot: string): string {
  return `/01/${gtin}/10/${encodeURIComponent(lot)}`;
}
