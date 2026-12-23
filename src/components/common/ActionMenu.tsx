import { Ellipsis, type LucideIcon } from 'lucide-react';
import { DropdownMenu } from 'radix-ui';

import { cn } from '$lib/css.utils';

import IconButton, { IconButtonTone } from './IconButton';

type ActionType = {
  icon: LucideIcon;
  isDisabled?: boolean;
  label: string;
  onSelect: () => void;
  tone: IconButtonTone;
};

type ActionMenuPropsType = {
  actions: ActionType[];
  label: string;
  target: string;
};

const ActionMenu = ({
  actions,
  label,
  target,
}: ActionMenuPropsType) => (
  <DropdownMenu.Root modal={false}>
    <DropdownMenu.Trigger asChild={true}>
      <IconButton icon={Ellipsis} label={label} target={target} tone={IconButtonTone.NEUTRAL} />
    </DropdownMenu.Trigger>
    <DropdownMenu.Portal>
      <DropdownMenu.Content
        align="end"
        className="z-30 min-w-48 rounded-sm border border-border-strong bg-popover py-1 shadow-floating"
        collisionPadding={8}
        sideOffset={4}
      >
        {actions.map(({
          icon: Icon,
          isDisabled,
          label: action,
          onSelect,
          tone,
        }) => (
          <DropdownMenu.Item
            className={cn('flex cursor-pointer items-center gap-2 px-3 py-1.5 text-[13px] outline-none select-none data-disabled:cursor-not-allowed data-disabled:opacity-50', tone === IconButtonTone.DANGER ? 'text-danger-foreground data-highlighted:bg-danger' : 'data-highlighted:bg-hover')}
            disabled={isDisabled}
            key={action}
            onSelect={onSelect}
          >
            <Icon aria-hidden={true} className="size-4 shrink-0" />
            {action}
          </DropdownMenu.Item>
        ))}
      </DropdownMenu.Content>
    </DropdownMenu.Portal>
  </DropdownMenu.Root>
);

export default ActionMenu;
