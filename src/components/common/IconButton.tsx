import type { LucideIcon } from 'lucide-react';
import type { ComponentProps } from 'react';

import { cn } from '$lib/css.utils';

import Tip from './Tip';

export enum IconButtonTone {
  DANGER = 'danger',
  NEUTRAL = 'neutral',
}

const TONES: Readonly<Record<IconButtonTone, string>> = {
  [IconButtonTone.DANGER]: 'text-danger-foreground hover:bg-danger',
  [IconButtonTone.NEUTRAL]: 'text-muted-foreground hover:bg-hover hover:text-foreground aria-pressed:bg-selected aria-pressed:text-primary-emphasis',
};

type IconButtonPropsType = Omit<ComponentProps<'button'>, 'aria-label' | 'children' | 'type'> & {
  icon: LucideIcon;
  label: string;
  target?: string;
  tone: IconButtonTone;
};

const IconButton = ({
  className,
  icon: Icon,
  label,
  target,
  tone,
  ...props
}: IconButtonPropsType) => (
  <Tip content={label}>
    <button
      aria-label={target === undefined ? label : `${label}: ${target}`}
      className={cn(
        'inline-grid size-8 shrink-0 place-items-center rounded-sm transition-[background-color,color,scale] duration-120 active:not-disabled:scale-96 disabled:opacity-50',
        TONES[tone],
        className,
      )}
      type="button"
      {...props}
    >
      <Icon aria-hidden={true} className="size-4" />
    </button>
  </Tip>
);

export default IconButton;
