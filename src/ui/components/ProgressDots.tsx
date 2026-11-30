type ProgressDotsProps = {
  index: number;
  total: number;
  className?: string;
  quiet?: boolean;
};

export function ProgressDots({ index, total, className, quiet = false }: ProgressDotsProps) {
  return (
    <div className={className ?? 'flex items-center gap-2 text-body-lg text-ink'} aria-hidden={quiet || undefined}>
      <span>
        {index} / {total}
      </span>
      <span aria-hidden="true" className="flex items-center gap-1">
        {Array.from({ length: total }, (_, dot) => (
          <span
            key={dot}
            data-dot={dot === index - 1 ? 'current' : 'rest'}
            className={
              dot === index - 1
                ? 'inline-block size-3.5 rounded-full bg-ink'
                : 'inline-block size-3.5 rounded-full border-2 border-control-border'
            }
          />
        ))}
      </span>
    </div>
  );
}
