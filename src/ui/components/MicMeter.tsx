import { Meter } from 'react-aria-components';
import { mr } from '../../domain/strings.mr';

const MIN_DB = -80;
const MAX_DB = 0;

export function dbPercent(db: number): number {
  return Math.min(100, Math.max(0, ((db - MIN_DB) / (MAX_DB - MIN_DB)) * 100));
}

type MicMeterProps = {
  db: number;
  threshold: number | null;
};

export function MicMeter({ db, threshold }: MicMeterProps) {
  const mark = threshold === null ? null : dbPercent(threshold);
  return (
    <Meter
      aria-label={mr['meter.label']}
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
