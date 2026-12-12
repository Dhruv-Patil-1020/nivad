import { Meter } from 'react-aria-components';
import { t } from '../../domain/i18n';
import type { UiLang } from '../../domain/types';
import { useUiLang } from '../../hooks/useSettings';

const MIN_DB = -80;
const MAX_DB = 0;

export function dbPercent(db: number): number {
  return Math.min(100, Math.max(0, ((db - MIN_DB) / (MAX_DB - MIN_DB)) * 100));
}

type MicMeterProps = {
  db: number;
  threshold: number | null;
  uiLang?: UiLang;
};

export function MicMeter({ db, threshold, uiLang }: MicMeterProps) {
  const activeLang = useUiLang();
  const lang = uiLang ?? activeLang;
  const mark = threshold === null ? null : dbPercent(threshold);
  return (
    <Meter
      aria-label={t('meter.label', lang)}
      value={dbPercent(db)}
      minValue={0}
      maxValue={100}
      className="mic-meter"
      data-layer="sound"
    >
      {({ percentage }) => (
        <div className="mic-meter-track">
          <div className="mic-meter-fill" style={{ width: `${percentage}%` }} />
          {mark === null ? null : <span className="mic-meter-mark" style={{ left: `${mark}%` }} />}
        </div>
      )}
    </Meter>
  );
}
