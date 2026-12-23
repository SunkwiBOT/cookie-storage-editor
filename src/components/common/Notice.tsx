import { Info, TriangleAlert } from 'lucide-react';
import type { ReactNode } from 'react';

import { cn } from '$lib/css.utils';

export enum NoticeTone {
  INFO = 'info',
  WARNING = 'warning',
}

const LOOKS = {
  [NoticeTone.INFO]: {
    className: 'bg-info text-info-foreground',
    icon: Info,
  },
  [NoticeTone.WARNING]: {
    className: 'bg-warning text-warning-foreground',
    icon: TriangleAlert,
  },
} as const;

type NoticePropsType = {
  children: ReactNode;
  tone: NoticeTone;
};

const Notice = ({
  children,
  tone,
}: NoticePropsType) => {
  const {
    className,
    icon: Icon,
  } = LOOKS[tone];

  return (
    <div
      className={cn('flex gap-2 rounded-sm px-3 py-2.5 text-[13px]', className)}
      data-tinted={true}
    >
      <Icon aria-hidden={true} className="mt-0.5 size-4 shrink-0" />
      <div className="min-w-0 wrap-anywhere">{children}</div>
    </div>
  );
};

export default Notice;
