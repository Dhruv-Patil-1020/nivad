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
    <div className="flex min-h-dvh flex-col bg-bg text-ink">
      <LiveRegion text={announcement} politeness="polite" />
      <header className="app-header bg-bg">
        <div className={`mx-auto flex min-h-16 w-full items-center justify-between gap-4 px-5 py-3 md:px-8 ${frame}`}>
          <div className="brand">
            <Logo />
            <h1 className="wordmark">{mr.wordmark}</h1>
          </div>
          <span className="person-pill">{personName}</span>
        </div>
      </header>
      <main className={`mx-auto flex w-full flex-1 flex-col px-5 md:px-8 ${frame}`}>{children}</main>
      <footer className="px-5 py-5 text-center text-caption text-ink-muted">
        <p>{mr.footer}</p>
      </footer>
    </div>
  );
}
