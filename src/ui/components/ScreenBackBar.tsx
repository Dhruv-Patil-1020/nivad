import type { ReactNode } from 'react';
import { ArrowLeft } from 'lucide-react';
import { t } from '../../domain/i18n';
import type { UiLang } from '../../domain/types';
import { useUiLang } from '../../hooks/useSettings';

type ScreenBackBarProps = {
  title: string;
  onBack: () => void;
  extra?: ReactNode;
  uiLang?: UiLang;
};

export function ScreenBackBar({ title, onBack, extra, uiLang }: ScreenBackBarProps) {
  const activeLang = useUiLang();
  const lang = uiLang ?? activeLang;
  return (
    <div className="screen-backbar">
      <button type="button" className="screen-back" onClick={onBack}>
        <ArrowLeft aria-hidden="true" size={22} strokeWidth={2.25} />
        <span>{t('nav.back', lang)}</span>
      </button>
      <h2 className="screen-backbar-title text-heading font-[700]">{title}</h2>
      {extra ? <div className="screen-backbar-extra">{extra}</div> : null}
    </div>
  );
}
