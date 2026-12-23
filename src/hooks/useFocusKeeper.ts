import { useEffect } from 'react';

const DIALOG_SELECTOR = '[role="alertdialog"], [role="dialog"], [role="menu"]';
const OPEN_ROW_SELECTOR = 'li:has([aria-current="true"])';

const listRows = (element: Element): Element[] => {
  const row = element.closest('li') ?? document.querySelector(OPEN_ROW_SELECTOR);

  if (!row) {
    return [];
  }

  const siblings = [
    ...row.parentElement?.children ?? [],
  ];
  const index = siblings.indexOf(row);

  return [
    ...siblings.slice(index),
    ...siblings.slice(0, index).toReversed(),
  ];
};

const findFallback = (rows: Element[]): HTMLElement | null | undefined => {
  for (const row of rows) {
    const control = row.isConnected ? row.querySelector<HTMLElement>('button:enabled') : null;

    if (control) {
      return control;
    }
  }

  return document.querySelector<HTMLElement>('main input[type="search"]') ??
    [
      ...document.querySelectorAll<HTMLElement>('main h1'),
    ].at(-1);
};

// ! From a control that disappears to its row, the next one, the previous one, else the search or the heading.
const useFocusKeeper = (): void => {
  useEffect(() => {
    let last: {
      element: HTMLElement;
      rows: Element[];
    } | null = null;

    const onFocus = ({
      target,
    }: FocusEvent): void => {
      if (target instanceof HTMLElement && !target.closest(DIALOG_SELECTOR)) {
        last = {
          element: target,
          rows: listRows(target),
        };
      }
    };

    // ! Nothing has the focus between the two events of a move: a change made there must not bring it back.
    const onMove = ({
      relatedTarget,
    }: FocusEvent): void => {
      if (relatedTarget instanceof Element && !relatedTarget.closest(DIALOG_SELECTOR)) {
        last = null;
      }
    };

    // ! A press on what takes no focus drops it on purpose.
    const onPress = (): void => {
      if (!document.querySelector(DIALOG_SELECTOR)) {
        last = null;
      }
    };

    const observer = new MutationObserver(() => {
      if (!last || document.activeElement !== document.body || document.querySelector(DIALOG_SELECTOR)) {
        return;
      }

      const {
        element,
        rows,
      } = last;

      if (element.isConnected && element.ariaBusy === 'true') {
        return;
      }

      const target = element.isConnected && !element.matches(':disabled') ? element : findFallback(rows);

      target?.focus();
    });

    document.addEventListener('focusin', onFocus);
    document.addEventListener('focusout', onMove, true);
    document.addEventListener('pointerdown', onPress, true);
    observer.observe(document.body, {
      childList: true,
      subtree: true,
    });

    return () => {
      document.removeEventListener('focusin', onFocus);
      document.removeEventListener('focusout', onMove, true);
      document.removeEventListener('pointerdown', onPress, true);
      observer.disconnect();
    };
  }, []);
};

export default useFocusKeeper;
