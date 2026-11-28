import type { ReactNode } from 'react';
import { mr, wordmarkLatin } from '../../domain/strings.mr';
import { LiveRegion } from './LiveRegion';

type AppShellProps = {
  personName?: string;
  children: ReactNode;
  announcement?: string;
};

export function AppShell({
  personName = mr['person.default'],
  children,
  announcement = '',
}: AppShellProps) {
  return (
    <div className="flex min-h-dvh flex-col bg-bg text-ink">
      <LiveRegion text={announcement} politeness="polite" />
      <header className="border-b border-line bg-bg">
        <div className="mx-auto flex h-16 w-full max-w-[720px] items-center justify-between gap-4 px-4 md:px-8">
          <div className="flex min-w-0 items-baseline gap-2">
            <h1 className="text-[1.75rem] leading-none font-[700] text-primary">{mr.wordmark}</h1>
            <span lang="en" className="text-base font-[450] text-ink-muted">
              {wordmarkLatin}
            </span>
          </div>
          <span className="shrink-0 rounded-pill border border-control-border bg-surface px-4 py-1 text-body-lg text-ink">
            {personName}
          </span>
        </div>
      </header>
      <main className="mx-auto w-full max-w-[720px] flex-1 px-4 md:px-8">{children}</main>
      <footer className="px-4 py-4 text-center text-caption text-ink-muted">
        <p>{mr.footer}</p>
      </footer>
    </div>
  );
}
