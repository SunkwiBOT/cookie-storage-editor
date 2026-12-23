import {
  type AriaAttributes,
  type ReactNode,
  type RefObject,
  useRef,
} from 'react';

import useEdgeFade from '$hooks/useEdgeFade';
import { cn } from '$lib/css.utils';

import { BOTTOM_BAR_HEIGHT } from './bottom-bar.constants';

type ScrollAreaPropsType = {
  areaRef?: RefObject<HTMLDivElement | null>;
  children: ReactNode;
  className?: string;
  contentClassName?: string;
  // ! For an area shorter than its content only at times: it keeps no room for the scrollbar.
  hasAutoScrollbar?: true;
  id?: string;
  // ! For a content with its own buttons stuck at the edges: they must not fade, nor hide what takes the focus.
  isUnfaded?: boolean;
  // ! For a content that takes no focus: the keyboard must still scroll it, and what it reaches needs a name.
  region?: Pick<AriaAttributes, 'aria-label' | 'aria-labelledby'>;
};

const ScrollArea = ({
  areaRef,
  children,
  className,
  contentClassName,
  hasAutoScrollbar,
  id,
  isUnfaded,
  region,
}: ScrollAreaPropsType) => {
  const ownRef = useRef<HTMLDivElement>(null);
  const area = areaRef ?? ownRef;
  const content = useRef<HTMLDivElement>(null);

  useEdgeFade(area, content);

  return (
    <div
      {...region}
      className={cn('edge-fade', hasAutoScrollbar && 'overflow-y-auto!', isUnfaded && 'mask-none!', className)}
      id={id}
      ref={area}
      role={region && 'region'}
      style={{
        scrollPaddingBottom: isUnfaded ? BOTTOM_BAR_HEIGHT : undefined,
      }}
      tabIndex={region && 0}
    >
      <div className={contentClassName} ref={content}>{children}</div>
    </div>
  );
};

export default ScrollArea;
