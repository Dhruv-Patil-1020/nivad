import type { CSSProperties, ReactNode } from 'react';
import { Button, type PressEvent } from 'react-aria-components';
import type { LucideIcon } from 'lucide-react';

export type BigButtonVariant = 'primary' | 'secondary' | 'danger' | 'confirm' | 'ghost' | 'terracotta' | 'sand';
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
  ariaPressed?: boolean;
};

const iconSize: Record<BigButtonSize, number> = {
  person: 36,
  caregiver: 24,
  'caregiver-sm': 22,
};

const iconStroke: Record<BigButtonSize, number> = {
  person: 2.5,
  caregiver: 2,
  'caregiver-sm': 2,
};

const sizeClass: Record<BigButtonSize, string> = {
  person: 'min-h-24 min-w-[140px] gap-3 rounded-person px-6 text-title font-[700]',
  caregiver: 'min-h-14 gap-2 rounded-control px-6 text-body-lg font-[700]',
  'caregiver-sm': 'min-h-14 gap-2 rounded-control px-4 text-body font-[700]',
};

const focusRing =
  'focus-visible:outline focus-visible:outline-[length:var(--focus-width)] focus-visible:outline-offset-[var(--focus-offset)]';

const variantClass: Record<BigButtonVariant, string> = {
  primary: [
    focusRing,
    'border border-transparent bg-primary text-white shadow-[0_1px_2px_oklch(0_0_0/0.12)] focus-visible:outline-ink',
    'data-[disabled]:!border-transparent data-[disabled]:!bg-surface-sunk data-[disabled]:!text-ink-muted data-[disabled]:shadow-none',
  ].join(' '),
  secondary: [
    focusRing,
    'border-2 border-primary bg-surface text-primary focus-visible:outline-focus',
    'data-[disabled]:!border-transparent data-[disabled]:!bg-surface-sunk data-[disabled]:!text-ink-muted',
  ].join(' '),
  danger: [
    focusRing,
    'border border-transparent bg-danger text-white shadow-[0_1px_2px_oklch(0_0_0/0.12)] focus-visible:outline-ink',
    'data-[disabled]:!border-transparent data-[disabled]:!bg-surface-sunk data-[disabled]:!text-ink-muted data-[disabled]:shadow-none',
  ].join(' '),
  confirm: [
    focusRing,
    'border border-transparent bg-confirm text-white shadow-[0_1px_2px_oklch(0_0_0/0.12)] focus-visible:outline-ink',
    'data-[disabled]:!border-transparent data-[disabled]:!bg-surface-sunk data-[disabled]:!text-ink-muted data-[disabled]:shadow-none',
  ].join(' '),
  ghost: [
    focusRing,
    'border border-transparent bg-transparent text-ink focus-visible:outline-focus',
    'data-[disabled]:!bg-surface-sunk data-[disabled]:!text-ink-muted',
  ].join(' '),
  terracotta: [
    focusRing,
    'border border-transparent bg-terracotta text-bg shadow-[0_1px_2px_oklch(0_0_0/0.12)] focus-visible:outline-ink',
    'data-[disabled]:!border-transparent data-[disabled]:!bg-surface-sunk data-[disabled]:!text-ink-muted data-[disabled]:shadow-none',
  ].join(' '),
  sand: [
    focusRing,
    'border-2 border-ink bg-surface-sunk text-ink focus-visible:outline-focus',
    'data-[disabled]:!border-transparent data-[disabled]:!bg-surface-sunk data-[disabled]:!text-ink-muted',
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
  ariaPressed,
}: BigButtonProps) {
  return (
    <Button
      type={type}
      {...(ariaLabel ? { 'aria-label': ariaLabel } : {})}
      aria-pressed={ariaPressed}
      data-variant={variant}
      data-size={size}
      className={classes(
        'big-button inline-flex items-center justify-center text-center whitespace-normal',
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
          strokeWidth={iconStroke[size]}
          className="shrink-0"
        />
      ) : null}
      <span className="min-w-0 text-balance">{children}</span>
    </Button>
  );
}
