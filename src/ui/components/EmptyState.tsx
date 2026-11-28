import type { ReactNode } from 'react';

type EmptyStateProps = {
  title: string;
  body?: string;
  action?: ReactNode;
};

export function EmptyState({ title, body, action }: EmptyStateProps) {
  return (
    <div className="flex flex-col items-start gap-4 rounded-stage border border-line bg-surface p-6">
      <h2 className="text-heading font-[650] text-ink">{title}</h2>
      {body ? <p className="text-body text-ink-muted">{body}</p> : null}
      {action}
    </div>
  );
}
