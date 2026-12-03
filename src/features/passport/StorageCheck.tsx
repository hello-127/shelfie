// "AI storage check": the Python-trained fruit spoilage model (ml/train_fruit.py), run in the browser.
// Real data: Mendeley 10.17632/czz68d9fwj.1 (CC BY 4.0). The model only knows 22-27 °C, so we say so honestly.
import { BrainCircuit } from 'lucide-react';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Card, FreshnessBadge } from '../../components/ui';
import { fruitSpoilageModel, fruitSpoilageRisk } from '../../engine/ml';
import type { FreshnessLabel } from '../../types';
import type { PassportData } from './usePassport';

/** Shelfie product id -> fruit name in the trained model. */
const MODEL_FRUIT: Record<string, string> = { tomato: 'Tomato' };

const level = (p: number): FreshnessLabel => (p < 0.3 ? 'green' : p < 0.7 ? 'yellow' : 'red');
const pct = (v: number) => `${Math.round(v * 100)}%`;

export function StorageCheck({ d }: { d: PassportData }) {
  const { t } = useTranslation('passport');
  const fruit = MODEL_FRUIT[d.product.id];
  const [tC, setT] = useState(25);
  const [rh, setRh] = useState(90);
  if (!fruit) return null;
  const range = fruitSpoilageRisk(fruit, 25, 90)?.range;
  const risk = fruitSpoilageRisk(fruit, tC, rh);
  const last = d.batch.readings.at(-1);
  const now = last ? fruitSpoilageRisk(fruit, last.tempC, last.rh) : undefined;
  const m = fruitSpoilageModel.metrics ?? {};
  if (!risk || !range) return null;

  return (
    <Card>
      <div className="flex items-center gap-2">
        <span className="flex h-9 w-9 items-center justify-center rounded-2xl bg-peach text-burgundy"><BrainCircuit size={18} aria-hidden /></span>
        <h2 className="text-lg font-bold">{t('ai.title')}</h2>
      </div>
      <p className="mt-2 text-sm text-ink/80">{t('ai.intro', { n: (m.nTrain ?? 0) + (m.nTest ?? 0) })}</p>

      <div className="mt-4 grid gap-4 sm:grid-cols-2">
        <label className="block text-sm">
          <span className="flex justify-between font-semibold"><span>{t('ai.temp')}</span><span dir="ltr">{tC} °C</span></span>
          <input type="range" className="mt-1 w-full accent-coral-dark" min={range.temperatureC[0]} max={range.temperatureC[1]} step={1} value={tC} onChange={(e) => setT(Number(e.target.value))} />
        </label>
        <label className="block text-sm">
          <span className="flex justify-between font-semibold"><span>{t('ai.humidity')}</span><span dir="ltr">{rh} %</span></span>
          <input type="range" className="mt-1 w-full accent-coral-dark" min={range.humidityPct[0]} max={range.humidityPct[1]} step={1} value={rh} onChange={(e) => setRh(Number(e.target.value))} />
        </label>
      </div>

      <div className="mt-4 flex flex-wrap items-center gap-3 rounded-2xl bg-cream p-4" aria-live="polite">
        <span className="text-sm font-semibold">{t('ai.result')}</span>
        <span className="text-2xl font-bold" dir="ltr">{pct(risk.pBad)}</span>
        <FreshnessBadge label={level(risk.pBad)} text={t(`ai.level.${level(risk.pBad)}`)} />
      </div>

      {last && now && (
        <p className="mt-3 text-sm text-ink/80">
          {now.inRange
            ? t('ai.batchIn', { t: last.tempC.toFixed(1), rh: Math.round(last.rh), p: pct(now.pBad) })
            : t('ai.batchOut', { t: last.tempC.toFixed(1), rh: Math.round(last.rh), min: range.temperatureC[0], max: range.temperatureC[1] })}
        </p>
      )}

      <p className="mt-3 text-xs text-ink/70">
        {t('ai.metrics', { acc: pct(m.accuracy ?? 0), fruitAcc: pct(m.accuracy_tomato ?? 0), base: pct(m.baselineAccuracy ?? 0), n: m.nTest ?? 0 })}
      </p>
      <p className="mt-1 text-xs text-ink/70">{t('ai.source')}</p>
    </Card>
  );
}
