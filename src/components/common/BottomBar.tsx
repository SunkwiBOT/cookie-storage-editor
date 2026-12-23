import {
  type ReactNode,
  useLayoutEffect,
  useRef,
} from 'react';

import { cn } from '$lib/css.utils';

import { BOTTOM_BAR_PROPERTY } from './bottom-bar.constants';

type BottomBarPropsType = {
  'aria-label'?: string;
  'children': ReactNode;
  'className'?: string;
};

// ! Gives its height to the notifications and to the scroll areas it covers: it takes two lines when narrow.
const BottomBar = ({
  children,
  className,
  ...props
}: BottomBarPropsType) => {
  const ref = useRef<HTMLDivElement>(null);

  useLayoutEffect(() => {
    const bar = ref.current;

    if (!bar) {
      return undefined;
    }

    const {
      style,
    } = document.documentElement;
    const observer = new ResizeObserver(() => {
      style.setProperty(BOTTOM_BAR_PROPERTY, `${String(bar.offsetHeight)}px`);
    });

    observer.observe(bar);

    return () => {
      observer.disconnect();
      style.removeProperty(BOTTOM_BAR_PROPERTY);
    };
  }, []);

  return (
    <div
      {...props}
      className={cn('flex flex-wrap items-center justify-end gap-2 border-t px-3.5 py-2.5', className)}
      ref={ref}
      role={props['aria-label'] === undefined ? undefined : 'region'}
    >
      {children}
    </div>
  );
};

export default BottomBar;
