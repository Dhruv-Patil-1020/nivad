import { useState, type ImgHTMLAttributes, type ReactNode } from 'react';

type FallbackImageProps = Omit<ImgHTMLAttributes<HTMLImageElement>, 'src' | 'onError'> & {
  src: string;
  fallback: ReactNode;
};

/**
 * Shows a photo. If that URL fails, the caller's icon replaces the image.
 * The failed URL is remembered, so a later src is tried again.
 */
export function FallbackImage({ src, fallback, alt = '', ...rest }: FallbackImageProps) {
  const [failedSrc, setFailedSrc] = useState<string | undefined>(undefined);
  if (failedSrc === src) return fallback;
  return (
    <img
      {...rest}
      alt={alt}
      src={src}
      onError={() => {
        setFailedSrc(src);
      }}
    />
  );
}
