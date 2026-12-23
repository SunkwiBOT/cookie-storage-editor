import { LoaderCircle, type LucideIcon } from 'lucide-react';
import type { ComponentProps } from 'react';

import { cn } from '$lib/css.utils';

export enum ButtonVariant {
  DANGER = 'danger',
  DANGER_SOLID = 'danger-solid',
  OUTLINE = 'outline',
  PRIMARY = 'primary',
}

const VARIANTS: Readonly<Record<ButtonVariant, string>> = {
  [ButtonVariant.DANGER]: 'border-transparent bg-danger text-danger-foreground hover:bg-danger-hover',
  [ButtonVariant.DANGER_SOLID]: 'border-transparent bg-destructive text-destructive-contrast hover:bg-destructive-hover',
  [ButtonVariant.OUTLINE]: 'border-border-strong hover:bg-hover',
  [ButtonVariant.PRIMARY]: 'border-primary-emphasis bg-primary text-primary-foreground hover:bg-primary-hover active:bg-primary-active dark:border-transparent',
};

type ButtonPropsType = ComponentProps<'button'> & {
  icon?: LucideIcon;
  isPending?: boolean;
  variant: ButtonVariant;
};

const Button = ({
  children,
  className,
  disabled,
  icon: Icon,
  isPending,
  variant,
  ...props
}: ButtonPropsType) => (
  <button
    aria-busy={isPending}
    className={cn(
      'inline-flex min-h-8 items-center justify-center gap-1.5 rounded-sm border px-3 py-1 text-[13px] font-semibold transition-[background-color,scale] duration-120 active:not-disabled:scale-96 disabled:opacity-50',
      VARIANTS[variant],
      className,
    )}
    disabled={disabled === true || isPending === true}
    type="button"
    {...props}
  >
    {isPending === true && <LoaderCircle aria-hidden={true} className="size-4 shrink-0 animate-spin" />}
    {isPending !== true && Icon && <Icon aria-hidden={true} className="size-4 shrink-0" />}
    {children}
  </button>
);

export default Button;
