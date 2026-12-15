/**
 * Deterministic 4-digit mutual arrival code derived from a booking's invoice number
 * so both client and companion can verify identity at public hotel reception desks.
 */
export function getLobbyHandshakeCode(invoiceNumber: string): string {
  let hash = 2166136261;
  for (let i = 0; i < invoiceNumber.length; i += 1) {
    hash ^= invoiceNumber.charCodeAt(i);
    hash = Math.imul(hash, 16777619);
  }
  const fourDigit = (Math.abs(hash) % 9000) + 1000;
  return String(fourDigit);
}
