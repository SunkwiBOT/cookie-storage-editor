import { useState } from 'react';

import type { DraftStoreType } from '$hooks/useDraft';

import type { NEW_ENTRY, OpenEntryType } from '../entry.types';

type OpenStateType<Item, Draft> = {
  changes: Partial<Draft>;
  id: OpenEntryType;
  // ! As last read: it stays when the site deletes it.
  item: Item | null;
};

type OpenEntryStateType<Item, Draft> = {
  close: (id: string) => void;
  // ! Typing in an entry opens it.
  draftOf: (id: string | typeof NEW_ENTRY) => DraftStoreType<Draft>;
  gone: Item | null;
  open: OpenEntryType;
  setOpen: (id: OpenEntryType) => void;
};

const useOpenEntry = <Item, Draft extends object>(
  items: ReadonlyMap<string, Item>,
): OpenEntryStateType<Item, Draft> => {
  const [
    state,
    setState,
  ] = useState<OpenStateType<Item, Draft>>({
    changes: {},
    id: null,
    item: null,
  });
  const find = (id: OpenEntryType): Item | null => typeof id === 'string' ? items.get(id) ?? null : null;
  const current = find(state.id);

  if (current !== null && current !== state.item) {
    setState({
      ...state,
      item: current,
    });
  }

  const reset = (id: OpenEntryType): OpenStateType<Item, Draft> => ({
    changes: {},
    id,
    item: find(id),
  });

  return {
    close: (id) => {
      setState((latest) => latest.id === id ? reset(null) : latest);
    },
    draftOf: (id) => ({
      changes: state.id === id ? state.changes : {},
      onChange: (update) => {
        setState((latest) => {
          const base = latest.id === id ? latest : reset(id);

          return {
            ...base,
            changes: update(base.changes),
          };
        });
      },
    }),
    gone: current === null ? state.item : null,
    // ! A saved cookie may belong to another site: it never comes in this list.
    open: typeof state.id === 'string' && current === null && state.item === null ? null : state.id,
    setOpen: (id) => {
      setState(reset(id));
    },
  };
};

export default useOpenEntry;
