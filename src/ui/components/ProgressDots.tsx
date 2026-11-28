type ProgressDotsProps = {
  index: number;
  total: number;
};

export function ProgressDots({ index, total }: ProgressDotsProps) {
  return (
    <div className="flex items-center gap-2 text-body-lg text-ink">
      <span>
        {index} / {total}
      </span>
      <span aria-hidden="true" className="flex items-center gap-1">
        {Array.from({ length: total }, (_, dot) => (
          <span
            key={dot}
            className={
              dot === index - 1
                ? 'inline-block h-2.5 w-2.5 rounded-full bg-ink'
                : 'inline-block h-2.5 w-2.5 rounded-full border-2 border-control-border'
            }
          />
        ))}
      </span>
    </div>
  );
}
