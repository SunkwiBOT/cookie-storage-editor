import { useRef } from 'react';

import { cn } from '$lib/css.utils';

import Tip from './Tip';

type CutTextPropsType = {
  children: string;
  className?: string;
};

const CutText = ({
  children,
  className,
}: CutTextPropsType) => {
  const ref = useRef<HTMLSpanElement>(null);

  return (
    <Tip
      canOpen={() => ref.current !== null && ref.current.scrollWidth > ref.current.clientWidth}
      content={children}
    >
      <span className={cn('block min-w-0 truncate', className)} ref={ref}>{children}</span>
    </Tip>
  );
};

export default CutText;
