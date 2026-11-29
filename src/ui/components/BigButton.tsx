import type { CSSProperties, ReactNode } from 'react';
import { Button, type PressEvent } from 'react-aria-components';
import type { LucideIcon } from 'lucide-react';

export type BigButtonVariant = 'primary' | 'secondary' | 'danger' | 'confirm' | 'ghost';
export type BigButtonSize = 'person' | 'caregiver' | 'caregiver-sm';

type BigButtonProps = {
  variant?: BigButtonVariant;
  size?: BigButtonSize;
  icon?: LucideIcon;
  children: ReactNode;
  onPress?: (event: PressEvent) => void;
  isDisabled?: boolean;
  className?: string;
  style?: CSSProperties;
  type?: 'button' | 'submit' | 'reset';
  ariaLabel?: string;
};

const iconSize: Record<BigButtonSize, number> = {
  person: 40,
  caregiver: 24,
  'caregiver-sm': 20,
};

const sizeClass: Record<BigButtonSize, string> = {
  person:
    'min-h-24 min-w-[140px] gap-3 rounded-person px-6 text-title font-[650]',
  caregiver: 'min-h-14 gap-2 rounded-control px-6 text-body-lg font-[600]',
  'caregiver-sm': 'min-h-12 gap-2 rounded-control px-4 text-body font-[600]',
};

const focusRing =
  'focus-visible:outline focus-visible:outline-[length:var(--focus-width)] focus-visible:outline-offset-[var(--focus-offset)]';

const variantClass: Record<BigButtonVariant, string> = {
  primary: [
    focusRing,
    'border-0 bg-primary text-white focus-visible:outline-ink',
    'data-[pressed]:!bg-[#084A47] data-[hovered]:brightness-105',
    'data-[disabled]:!bg-surface-sunk data-[disabled]:!text-ink-muted data-[disabled]:!brightness-100',
  ].join(' '),
  secondary: [
    focusRing,
    'border-2 border-primary bg-surface text-primary focus-visible:outline-focus',
    'data-[pressed]:!border-primary data-[pressed]:!bg-primary-soft',
    'data-[hovered]:bg-primary-soft/40',
    'data-[disabled]:!border-transparent data-[disabled]:!bg-surface-sunk data-[disabled]:!text-ink-muted',
  ].join(' '),
  danger: [
    focusRing,
    'border-0 bg-danger text-white focus-visible:outline-ink',
    'data-[pressed]:!bg-[#86201A] data-[hovered]:brightness-105',
    'data-[disabled]:!bg-surface-sunk data-[disabled]:!text-ink-muted data-[disabled]:!brightness-100',
  ].join(' '),
  confirm: [
    focusRing,
    'border-0 bg-confirm text-white focus-visible:outline-ink',
    'data-[pressed]:!bg-[#0F4A25] data-[hovered]:brightness-105',
    'data-[disabled]:!bg-surface-sunk data-[disabled]:!text-ink-muted data-[disabled]:!brightness-100',
  ].join(' '),
  ghost: [
    focusRing,
    'border-0 bg-transparent text-ink focus-visible:outline-focus',
    'data-[pressed]:!bg-surface-sunk data-[hovered]:bg-surface-sunk/70',
    'data-[disabled]:!bg-surface-sunk data-[disabled]:!text-ink-muted',
  ].join(' '),
};

function classes(...parts: Array<string | undefined>): string {
  return parts.filter(Boolean).join(' ');
}

export function BigButton({
  variant = 'primary',
  size = 'caregiver',
  icon: Icon,
  children,
  onPress,
  isDisabled = false,
  className,
  style,
  type = 'button',
  ariaLabel,
}: BigButtonProps) {
  return (
    <Button
      type={type}
      {...(ariaLabel ? { 'aria-label': ariaLabel } : {})}
      data-variant={variant}
      data-size={size}
      className={classes(
        'big-button inline-flex items-center justify-center text-center whitespace-normal transition-colors duration-[var(--motion-fade)]',
        'cursor-pointer data-[disabled]:cursor-not-allowed',
        sizeClass[size],
        variantClass[variant],
        className,
      )}
      style={style}
      isDisabled={isDisabled}
      onPress={onPress}
    >
      {Icon ? (
        <Icon
          aria-hidden="true"
          absoluteStrokeWidth
          size={iconSize[size]}
          strokeWidth={2}
          className="shrink-0"
        />
      ) : null}
      <span className="min-w-0 text-balance">{children}</span>
    </Button>
  );
}
