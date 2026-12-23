import { useVirtualizer } from '@tanstack/react-virtual';
import {
  type ReactNode,
  useCallback,
  useLayoutEffect,
  useRef,
} from 'react';

import useRowFocus from '$hooks/useRowFocus';

import { ROW_HEIGHT } from './row.constants';
import ScrollArea from './ScrollArea';

const OVERSCAN = 10;

type VirtualListPropsType<Item> = {
  children?: ReactNode;
  className: string;
  // ! For a list beside an editor: Tab stops on one row only, the arrows lead to the others.
  isSingleStop: boolean;
  isUnfaded: boolean;
  items: Item[];
  // ! Drawn even when it is scrolled away: it holds what the user types.
  pinnedId: string | null;
  renderItem: (item: Item, isReachable: boolean) => ReactNode;
};

const VirtualList = <Item extends {
  id: string;
}>({
  children,
  className,
  isSingleStop,
  isUnfaded,
  items,
  pinnedId,
  renderItem,
}: VirtualListPropsType<Item>) => {
  const area = useRef<HTMLDivElement>(null);
  const previousPinnedId = useRef(pinnedId);
  const {
    focusedId,
    listProps,
  } = useRowFocus(isSingleStop);
  const indexOf = (id: string | null): number => id === null ? -1 : items.findIndex((item) => item.id === id);
  const pinned = indexOf(pinnedId);
  const focused = indexOf(focusedId);
  const [
    stop = 0,
  ] = [
    focused,
    pinned,
  ].filter((index) => index !== -1);

  const virtualizer = useVirtualizer<HTMLDivElement, HTMLLIElement>({
    count: items.length,
    estimateSize: () => ROW_HEIGHT,
    getItemKey: useCallback((index: number) => items[index]?.id ?? index, [
      items,
    ]),
    getScrollElement: () => area.current,
    overscan: OVERSCAN,
    rangeExtractor: useCallback(({
      count,
      endIndex,
      overscan,
      startIndex,
    }) => {
      const first = Math.max(startIndex - overscan, 0);
      const last = Math.min(endIndex + overscan, count - 1);
      // ! The neighbors of the focused row too: Tab goes to the next control that is drawn.
      const kept = [
        pinned,
        ...focused === -1
          ? []
          : [
              focused - 1,
              focused,
              focused + 1,
            ],
      ].filter((index) => index >= 0 && index < count);

      return [
        ...new Set([
          ...kept,
          ...Array.from({
            length: last - first + 1,
          }, (_, offset) => first + offset),
        ]),
      ].toSorted((one, other) => one - other);
    }, [
      focused,
      pinned,
    ]),
  });

  // ! The rows are in the flow: the browser already keeps the visible ones in place.
  virtualizer.shouldAdjustScrollPositionOnItemSizeChange = () => false;

  // ! A row folded while out of sight is no longer drawn: nothing else tells that it shrank.
  useLayoutEffect(() => {
    const folded = previousPinnedId.current;

    previousPinnedId.current = pinnedId;

    if (folded !== null && folded !== pinnedId) {
      const index = items.findIndex(({
        id,
      }) => id === folded);

      if (index !== -1) {
        virtualizer.resizeItem(index, ROW_HEIGHT);
      }
    }
  }, [
    items,
    pinnedId,
    virtualizer,
  ]);

  const rows: ReactNode[] = [];
  let end = 0;
  let gaps = 0;

  const addGap = (start: number): void => {
    if (start > end) {
      gaps += 1;
      rows.push(
        <li
          aria-hidden={true}
          key={`gap ${String(gaps)}`}
          style={{
            height: start - end,
          }}
        />,
      );
    }
  };

  for (const row of virtualizer.getVirtualItems()) {
    const item = items[row.index];

    if (item) {
      addGap(row.start);
      rows.push(
        <li
          aria-posinset={row.index + 1}
          aria-setsize={items.length}
          data-index={row.index}
          data-row={item.id}
          key={`row ${item.id}`}
          ref={virtualizer.measureElement}
        >
          {renderItem(item, !isSingleStop || row.index === stop)}
        </li>,
      );
      end = row.end;
    }
  }

  addGap(virtualizer.getTotalSize());

  return (
    <ScrollArea areaRef={area} className={className} isUnfaded={isUnfaded}>
      <ul {...listProps}>{rows}</ul>
      {children}
    </ScrollArea>
  );
};

export default VirtualList;
