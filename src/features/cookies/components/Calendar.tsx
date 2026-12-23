import { ChevronLeft, ChevronRight } from 'lucide-react';
import {
  type KeyboardEvent,
  useLayoutEffect,
  useRef,
  useState,
} from 'react';

import IconButton, { IconButtonTone } from '$components/common/IconButton';
import { useTranslator } from '$i18n/translator';
import { cn } from '$lib/css.utils';

import {
  addMonths,
  clampDay,
  DAY_MS,
  listWeeks,
  readFirstDay,
  toWeekDay,
  WEEK_DAYS,
} from '../calendar.utils';

const YEAR_MONTHS = 12;

type CalendarPropsType = {
  // ! At midnight in UTC, like every day here.
  chosen: number | null;
  onChoose: (day: number) => void;
};

const readToday = (): number => {
  const now = new Date();

  return Date.UTC(now.getFullYear(), now.getMonth(), now.getDate());
};

const Calendar = ({
  chosen,
  onChoose,
}: CalendarPropsType) => {
  const {
    dateLocale,
  } = useTranslator();
  const grid = useRef<HTMLTableElement>(null);
  const isMoved = useRef(false);
  const today = readToday();
  const [
    active,
    setActive,
  ] = useState(chosen ?? today);

  // ! The day to focus may be in a month not drawn before.
  useLayoutEffect(() => {
    if (isMoved.current) {
      isMoved.current = false;
      grid.current?.querySelector<HTMLElement>('[tabindex="0"]')?.focus();
    }
  }, [
    active,
  ]);

  const format = (day: number, options: Intl.DateTimeFormatOptions): string => new Intl.DateTimeFormat(dateLocale, {
    ...options,
    calendar: 'gregory',
    timeZone: 'UTC',
  }).format(day);
  const formatMonth = (day: number): string => format(day, {
    month: 'long',
    year: 'numeric',
  });

  const firstDay = readFirstDay(dateLocale);
  const weeks = listWeeks(active, firstDay);
  const weekStart = active - toWeekDay(active, firstDay) * DAY_MS;
  const weekDays = Array.from({
    length: WEEK_DAYS,
  }, (_, index) => weekStart + index * DAY_MS);
  const previous = addMonths(active, -1);
  const next = addMonths(active, 1);

  const move = (event: KeyboardEvent): void => {
    const months = event.shiftKey ? YEAR_MONTHS : 1;
    const target = new Map([
      [
        'ArrowDown',
        active + WEEK_DAYS * DAY_MS,
      ],
      [
        'ArrowLeft',
        active - DAY_MS,
      ],
      [
        'ArrowRight',
        active + DAY_MS,
      ],
      [
        'ArrowUp',
        active - WEEK_DAYS * DAY_MS,
      ],
      [
        'End',
        weekStart + (WEEK_DAYS - 1) * DAY_MS,
      ],
      [
        'Home',
        weekStart,
      ],
      [
        'PageDown',
        addMonths(active, months),
      ],
      [
        'PageUp',
        addMonths(active, -months),
      ],
    ]).get(event.key);

    if (target === undefined) {
      return;
    }

    event.preventDefault();
    isMoved.current = true;
    setActive(clampDay(target));
  };

  return (
    <div className="grid gap-1 p-2">
      <div className="flex items-center justify-between">
        <IconButton
          icon={ChevronLeft}
          label={formatMonth(previous)}
          onClick={() => {
            setActive(previous);
          }}
          tone={IconButtonTone.NEUTRAL}
        />
        <p aria-live="polite" className="text-[13px] font-semibold first-letter:uppercase">{formatMonth(active)}</p>
        <IconButton
          icon={ChevronRight}
          label={formatMonth(next)}
          onClick={() => {
            setActive(next);
          }}
          tone={IconButtonTone.NEUTRAL}
        />
      </div>
      <table aria-label={formatMonth(active)} className="border-collapse text-center text-xs" onKeyDown={move} ref={grid} role="grid">
        <thead>
          <tr>
            {weekDays.map((day) => (
              <th
                abbr={format(day, {
                  weekday: 'long',
                })}
                className="h-5 p-0 font-medium text-muted-foreground"
                key={day % (WEEK_DAYS * DAY_MS)}
                scope="col"
              >
                {format(day, {
                  weekday: 'narrow',
                })}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {weeks.map((week, row) => (
            <tr className="h-7" key={String(row)}>
              {week.map((day, column) => (
                <td aria-selected={day !== null && day === chosen} className="size-7 p-0" key={String(column)} role="gridcell">
                  {day !== null && (
                    <button
                      aria-current={day === today ? 'date' : undefined}
                      aria-label={format(day, {
                        dateStyle: 'full',
                      })}
                      className={cn(
                        'size-7 rounded-sm border border-transparent focus-visible:-outline-offset-1',
                        day < today && 'text-muted-foreground',
                        day === today && 'border-primary-emphasis',
                        day === chosen ? 'bg-primary font-semibold text-primary-foreground' : 'hover:bg-hover',
                      )}
                      onClick={() => {
                        onChoose(day);
                      }}
                      tabIndex={day === active ? 0 : -1}
                      type="button"
                    >
                      {new Date(day).getUTCDate()}
                    </button>
                  )}
                </td>
              ))}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
};

export default Calendar;
