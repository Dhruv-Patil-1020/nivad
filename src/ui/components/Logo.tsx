type LogoProps = {
  size?: number;
};

/** The निवड mark, with the two sound arcs. Hidden when the wordmark sits beside it. */
export function Logo({ size = 42 }: LogoProps) {
  const height = Math.round((size * 64) / 72);
  return (
    <svg
      xmlns="http://www.w3.org/2000/svg"
      viewBox="0 0 72 64"
      width={size}
      height={height}
      aria-hidden="true"
      className="brand-logo"
    >
      <path
        d="M10 14H47M41 14V50M41 29H24.5A10.5 10.5 0 1 0 33.1 45.5"
        fill="none"
        stroke="var(--color-terracotta)"
        strokeWidth="5.4"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
      <circle cx="24.5" cy="39.5" r="4" fill="var(--color-ink)" />
      <path
        d="M50.5 26Q56 34 50.5 42"
        fill="none"
        stroke="var(--color-brass)"
        strokeWidth="4.6"
        strokeLinecap="round"
      />
      <path
        d="M58 21.5Q66.5 34 58 46.5"
        fill="none"
        stroke="var(--color-terracotta)"
        strokeWidth="4.6"
        strokeLinecap="round"
      />
    </svg>
  );
}
