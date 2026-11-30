import { TriangleAlert } from 'lucide-react';
import type { LucideIcon } from 'lucide-react';

type ErrorBannerProps = {
  message: string;
  nextStep: string;
  english: string;
  icon?: LucideIcon;
};

export function ErrorBanner({
  message,
  nextStep,
  english,
  icon: Icon = TriangleAlert,
}: ErrorBannerProps) {
  return (
    <div
      role="alert"
      className="flex gap-3 rounded-control border-l-4 border-solid border-danger bg-danger-soft p-4 text-ink"
    >
      <Icon aria-hidden="true" absoluteStrokeWidth size={28} strokeWidth={2} className="mt-1 shrink-0 text-danger" />
      <div className="flex min-w-0 flex-col gap-1">
        <p className="text-body-lg font-[700] text-ink">{message}</p>
        <p className="text-body-lg text-ink">{nextStep}</p>
        <p lang="en" className="text-caption text-ink">
          {english}
        </p>
      </div>
    </div>
  );
}
