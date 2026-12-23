import {
  Fragment,
  type KeyboardEvent,
  useEffect,
  useRef,
} from 'react';

import useEdgeFade from '$hooks/useEdgeFade';
import { useTranslator } from '$i18n/translator';

import {
  type Area,
  AREA_LABELS,
  AREAS,
  TAB_LABELS,
} from '../area.constants';

export const AREA_PANEL_ID = 'area-panel';
export const toTabId = (area: Area): string => `area-tab-${area}`;

type AreaTabsPropsType = {
  area: Area;
  counts: Partial<Record<Area, number>>;
  onSelect: (area: Area) => void;
};

const AreaTabs = ({
  area,
  counts,
  onSelect,
}: AreaTabsPropsType) => {
  const {
    formatNumber,
    text,
  } = useTranslator();
  const scroller = useRef<HTMLDivElement>(null);
  const list = useRef<HTMLDivElement>(null);

  useEdgeFade(scroller, list);

  useEffect(() => {
    list.current?.querySelector(`#${toTabId(area)}`)?.scrollIntoView({
      block: 'nearest',
      inline: 'nearest',
    });
  }, [
    area,
  ]);

  const move = (event: KeyboardEvent<HTMLButtonElement>): void => {
    const step = new Map([
      [
        'ArrowLeft',
        -1,
      ],
      [
        'ArrowRight',
        1,
      ],
    ]).get(event.key);

    if (step !== undefined) {
      const tabs = [
        ...event.currentTarget.parentElement?.querySelectorAll('button') ?? [],
      ];

      event.preventDefault();
      tabs.at((tabs.indexOf(event.currentTarget) + step) % tabs.length)?.focus();
    }
  };

  return (
    <div className="border-b">
      <div className="edge-fade-x" ref={scroller}>
        <div className="flex w-full min-w-min px-3.5" ref={list} role="tablist">
          {AREAS.map((option, index) => {
            const count = counts[option];
            const shownCount = count === undefined ? null : formatNumber(count);
            const label = text(AREA_LABELS[option]);
            const isSelected = option === area;

            return (
              <Fragment key={option}>
                {index > 0 && <span className="min-w-1.5 shrink basis-4" role="presentation" />}
                <button
                  aria-controls={isSelected ? AREA_PANEL_ID : undefined}
                  aria-label={shownCount === null ? label : `${label} (${shownCount})`}
                  aria-selected={isSelected}
                  className="relative flex h-9 shrink-0 scroll-mx-6 items-center gap-1.5 text-[13px] font-medium whitespace-nowrap text-muted-foreground after:absolute after:inset-x-0 after:bottom-0 after:h-0.5 hover:text-foreground focus-visible:-outline-offset-2 aria-selected:text-foreground aria-selected:after:bg-primary-emphasis"
                  id={toTabId(option)}
                  onClick={() => {
                    onSelect(option);
                  }}
                  onKeyDown={move}
                  role="tab"
                  tabIndex={isSelected ? 0 : -1}
                  type="button"
                >
                  {text(TAB_LABELS[option])}
                  {shownCount !== null && <b>{shownCount}</b>}
                </button>
              </Fragment>
            );
          })}
        </div>
      </div>
    </div>
  );
};

export default AreaTabs;
