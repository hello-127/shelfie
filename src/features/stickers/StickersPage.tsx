// /stickers: printable A4 sheet of GS1 Digital Link QR stickers + PNG download.
import { Download, Printer } from 'lucide-react';
import QRCode from 'qrcode';
import { useEffect, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Button, LogoMark, Page, SimulatedDataBanner } from '../../components/ui';
import { batches as baseBatches, getProduct } from '../../data';
import { digitalLinkPath } from '../../data/gs1';
import { useStore } from '../../state/store';
import type { Batch } from '../../types';

const urlFor = (b: Batch) => `${window.location.origin}${digitalLinkPath(b.gtin, b.lot)}`;

const printCss = `
@media print {
  @page { size: A4; margin: 10mm; }
  html, body { background: #fff !important; }
  header, footer, .no-print { display: none !important; }
  main { padding: 0 !important; max-width: none !important; }
  .sticker-grid { display: grid !important; grid-template-columns: repeat(3, 1fr) !important; gap: 4mm !important; }
  .sticker { break-inside: avoid; page-break-inside: avoid; box-shadow: none !important; border: 0.3mm dashed #bbb !important; padding: 2mm !important; }
  .sticker a { width: 30mm !important; margin-top: 1mm !important; }
  * { animation: none !important; transition: none !important; opacity: 1 !important; transform: none !important; }
}`;

function useQrSvg(text: string) {
  const [svg, setSvg] = useState('');
  useEffect(() => {
    let alive = true;
    QRCode.toString(text, { type: 'svg', margin: 0, errorCorrectionLevel: 'M', color: { dark: '#2A1A1F', light: '#FFFFFF' } })
      .then((s) => { if (alive) setSvg(s); })
      .catch(() => setSvg(''));
    return () => { alive = false; };
  }, [text]);
  return svg;
}

async function downloadPng(b: Batch, labels: { product: string; scan: string; demo: string }) {
  const W = 600, H = 760;
  const c = document.createElement('canvas');
  c.width = W; c.height = H;
  const g = c.getContext('2d');
  if (!g) return;
  await document.fonts?.ready;
  g.fillStyle = '#FFFFFF'; g.fillRect(0, 0, W, H);
  // logo mark + wordmark
  const mark = new Image(); mark.src = '/brand/shelfie-mark-192.webp';
  await mark.decode().catch(() => undefined);
  if (mark.complete && mark.naturalWidth) g.drawImage(mark, 36, 30, 66, 66);
  g.fillStyle = '#6B1F2A'; g.textAlign = 'left'; g.font = '800 36px Manrope, Arial, sans-serif'; g.fillText('Shelfie', 110, 76);
  // QR
  const qr = document.createElement('canvas');
  await QRCode.toCanvas(qr, urlFor(b), { margin: 0, width: 380, errorCorrectionLevel: 'M', color: { dark: '#2A1A1F', light: '#FFFFFF' } });
  g.drawImage(qr, (W - 380) / 2, 120);
  g.textAlign = 'center';
  g.fillStyle = '#C0382B'; g.font = '700 26px Manrope, Arial, sans-serif'; g.fillText(labels.scan, W / 2, 545);
  g.fillStyle = '#2A1A1F'; g.font = '700 30px Manrope, Arial, sans-serif'; g.fillText(labels.product, W / 2, 595);
  g.font = '500 22px monospace'; g.fillText(`LOT ${b.lot}`, W / 2, 637); g.fillText(`GTIN ${b.gtin}`, W / 2, 669);
  g.fillStyle = '#2A1A1F99'; g.font = '400 18px Manrope, Arial, sans-serif'; g.fillText(labels.demo, W / 2, 720);
  const a = document.createElement('a');
  a.download = `shelfie-${b.id}.png`;
  a.href = c.toDataURL('image/png');
  a.click();
}

export function Sticker({ b }: { b: Batch }) {
  const { t, i18n } = useTranslation('passport');
  const lang = i18n.language === 'ar' ? 'ar' : 'en';
  const product = getProduct(b.productId);
  const name = product?.name[lang] ?? b.productId;
  const svg = useQrSvg(urlFor(b));
  return (
    <div className="sticker flex flex-col items-center rounded-2xl bg-white p-4 text-center shadow-soft" data-testid="sticker">
      <div className="flex w-full items-center justify-between">
        <span className="inline-flex items-center gap-1.5" dir="ltr">
          <LogoMark size={20} />
          <span className="font-heading text-sm font-bold text-burgundy">Shelfie</span>
        </span>
        <button
          type="button"
          onClick={() => void downloadPng(b, { product: name, scan: t('stickers.scanFor'), demo: t('stickers.demo') })}
          className="no-print rounded-lg p-1.5 text-burgundy hover:bg-peach/60"
          aria-label={t('stickers.download', { id: b.id })}
          title={t('stickers.downloadShort')}
        >
          <Download size={16} aria-hidden />
        </button>
      </div>
      <a href={urlFor(b)} className="mt-2 block w-[70%] max-w-40" aria-label={t('stickers.open', { id: b.id })}>
        {svg ? <span className="block aspect-square [&>svg]:h-full [&>svg]:w-full" dangerouslySetInnerHTML={{ __html: svg }} /> : <span className="block aspect-square animate-pulse rounded bg-cream" />}
      </a>
      <p className="mt-2 text-xs font-bold text-coral-dark">{t('stickers.scanFor')}</p>
      <p className="text-sm font-semibold leading-tight text-ink">{name}</p>
      <p className="mt-0.5 font-mono text-[10px] leading-tight text-ink/80" dir="ltr">LOT {b.lot}<br />GTIN {b.gtin}</p>
      <p className="mt-1 text-[9px] text-ink/70">{t('stickers.demo')}</p>
    </div>
  );
}

export default function StickersPage() {
  const { t } = useTranslation('passport');
  const shipped = useStore((s) => s.shippedBatches);
  const batches = [...baseBatches, ...shipped];
  return (
    <Page>
      <style>{printCss}</style>
      <div className="no-print">
        <SimulatedDataBanner />
        <div className="mb-6 flex flex-wrap items-end justify-between gap-3">
          <div>
            <h1 className="text-3xl font-bold">{t('common:pages.stickers')}</h1>
            <p className="mt-1 text-sm text-ink/70">{t('stickers.intro', { count: batches.length })}</p>
            <p className="mt-1 break-all font-mono text-xs text-ink/70" dir="ltr">{window.location.origin}/01/…/10/…</p>
          </div>
          <Button onClick={() => window.print()} data-testid="print-stickers"><Printer size={16} aria-hidden /> {t('stickers.print')}</Button>
        </div>
      </div>
      <div className="sticker-grid grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-4">
        {batches.map((b) => <Sticker key={b.id} b={b} />)}
      </div>
    </Page>
  );
}
