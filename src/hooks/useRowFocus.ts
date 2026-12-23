import {
  type FocusEvent,
  type KeyboardEvent,
  useState,
} from 'react';

const ROW_SELECTOR = '[data-row]';
const STEPS: ReadonlyMap<string, number> = new Map([
  [
    'ArrowDown',
    1,
  ],
  [
    'ArrowUp',
    -1,
  ],
]);

const closestRow = (target: EventTarget): HTMLElement | null =>
  target instanceof HTMLElement ? target.closest<HTMLElement>(ROW_SELECTOR) : null;

const listControls = (row: Element | undefined): HTMLButtonElement[] => [
  ...row?.querySelectorAll('button') ?? [],
];

type RowFocusType = {
  focusedId: string | null;
  listProps: {
    onFocus: (event: FocusEvent<HTMLElement>) => void;
    onKeyDown: (event: KeyboardEvent<HTMLElement>) => void;
  };
};

// ! Each row of the list carries its id in `data-row`. The arrows go to the same control of the next row.
const useRowFocus = (hasArrows: boolean): RowFocusType => {
  const [
    focusedId,
    setFocusedId,
  ] = useState<string | null>(null);

  return {
    focusedId,
    listProps: {
      onFocus: ({
        target,
      }) => {
        const row = closestRow(target);

        if (row) {
          setFocusedId(row.dataset.row ?? null);
        }
      },
      onKeyDown: (event) => {
        const step = STEPS.get(event.key);
        const row = closestRow(event.target);

        if (!hasArrows || step === undefined || !row) {
          return;
        }

        const rows = [
          ...event.currentTarget.querySelectorAll(ROW_SELECTOR),
        ];
        const controls = listControls(rows[rows.indexOf(row) + step]);
        const position = listControls(row).findIndex((control) => control === event.target);
        const same = controls[position];
        const next = same?.disabled === false ? same : controls[0];

        event.preventDefault();
        next?.focus();
      },
    },
  };
};

export default useRowFocus;
