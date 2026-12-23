import { Tooltip } from 'radix-ui';
import { type ReactNode, useState } from 'react';

type TipPropsType = {
  canOpen?: () => boolean;
  children: ReactNode;
  content: ReactNode;
};

const Tip = ({
  canOpen,
  children,
  content,
}: TipPropsType) => {
  const [
    isOpen,
    setIsOpen,
  ] = useState(false);

  return (
    <Tooltip.Root
      onOpenChange={(next) => {
        setIsOpen(next && canOpen?.() !== false);
      }}
      open={isOpen}
    >
      <Tooltip.Trigger
        asChild={true}
        onFocus={(event) => {
          if (!event.currentTarget.matches(':focus-visible')) {
            event.preventDefault();
          }
        }}
      >
        {children}
      </Tooltip.Trigger>
      <Tooltip.Portal>
        <Tooltip.Content
          className="z-50 max-w-64 rounded-sm border border-border-strong bg-popover px-2 py-1 text-xs text-foreground shadow-floating"
          collisionPadding={8}
          sideOffset={4}
        >
          <span className="line-clamp-12 wrap-anywhere">{content}</span>
        </Tooltip.Content>
      </Tooltip.Portal>
    </Tooltip.Root>
  );
};

export default Tip;
