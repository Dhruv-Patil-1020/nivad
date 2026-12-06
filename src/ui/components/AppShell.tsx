import type { ReactNode } from 'react';
import { mr } from '../../domain/strings.mr';
import { LiveRegion } from './LiveRegion';
import { Logo } from './Logo';

type AppShellProps = {
  personName?: string;
  children: ReactNode;
  announcement?: string;
  wide?: boolean;
};

export function AppShell({
  personName = mr['person.default'],
  children,
  announcement = '',
  wide = false,
}: AppShellProps) {
  const frame = wide ? 'max-w-[1120px]' : 'max-w-[720px]';
  return (
    <div className="flex min-h-dvh flex-col app-shell text-ink">
      <LiveRegion text={announcement} politeness="polite" />
      <header className="app-header">
        <div className={`mx-auto flex min-h-16 w-full items-center justify-between gap-4 px-5 py-3 md:px-8 ${frame}`}>
          <div className="brand">
            <Logo />
            <h1 className="wordmark">{mr.wordmark}</h1>
          </div>
          <span className="person-pill">{personName}</span>
        </div>
      </header>
      <main className={`mx-auto flex w-full flex-1 flex-col px-5 md:px-8 ${frame}`}>{children}</main>
      <footer className="app-subtitle px-5 py-4 text-center">
        <p>{mr.footer}</p>
      </footer>
    </div>
  );
}
