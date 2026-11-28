type LiveRegionProps = {
  text: string;
  politeness?: 'polite' | 'assertive';
};

export function LiveRegion({ text, politeness = 'polite' }: LiveRegionProps) {
  return (
    <div aria-live={politeness} aria-atomic="true" className="sr-only">
      {text}
    </div>
  );
}
