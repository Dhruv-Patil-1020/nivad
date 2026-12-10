import type { ReactNode } from 'react';
import { ArrowLeft } from 'lucide-react';
import { mr } from '../../domain/strings.mr';

type ScreenBackBarProps = {
  title: string;
  onBack: () => void;
  extra?: ReactNode;
};

export function ScreenBackBar({ title, onBack, extra }: ScreenBackBarProps) {
  return (
    <div className="screen-backbar">
      <button type="button" className="screen-back" onClick={onBack}>
        <ArrowLeft aria-hidden="true" size={22} strokeWidth={2.25} />
        <span>{mr['nav.back']}</span>
      </button>
      <h2 className="screen-backbar-title text-heading font-[700]">{title}</h2>
      {extra ? <div className="screen-backbar-extra">{extra}</div> : null}
    </div>
  );
}
