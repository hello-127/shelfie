// Turns scanned QR text or typed input into a passport path. Owner: chat 4.
import { batches } from '../../data';
import { digitalLinkPath } from '../../data/gs1';

/** Accepts GS1 Digital Link URLs/paths, /p/ links, batch ids or lot numbers. Returns an in-app path or null. */
export function scanToPath(raw: string): string | null {
  const text = raw.trim();
  if (!text) return null;
  let path = text;
  try {
    if (/^https?:\/\//i.test(text)) path = new URL(text).pathname;
  } catch { /* not a URL */ }

  const dl = path.match(/\/01\/(\d{8,14})\/10\/([^/?#]+)/);
  if (dl?.[1] && dl[2]) {
    const lot = decodeURIComponent(dl[2]);
    const b = batches.find((x) => x.gtin === dl[1] && x.lot === lot);
    return b ? digitalLinkPath(b.gtin, b.lot) : null;
  }
  const short = path.match(/\/p\/([^/?#]+)/);
  const key = (short?.[1] ? decodeURIComponent(short[1]) : text).toUpperCase();
  const b = batches.find((x) => x.id.toUpperCase() === key || x.lot.toUpperCase() === key);
  return b ? digitalLinkPath(b.gtin, b.lot) : null;
}
