import { useQueryClient } from '@tanstack/react-query';
import { HardDrive, Trash } from 'lucide-react';
import { type ReactNode, useMemo } from 'react';

import EmptyState from '$components/common/EmptyState';
import { useApp } from '$features/app/app.context';
import { AREA_LABELS } from '$features/app/area.constants';
import { useLeaveGuard } from '$features/app/leave-guard.context';
import { QueryKey } from '$features/app/query-keys.constants';
import BrowserToolbar, { type ToolbarActionsType } from '$features/entries/components/BrowserToolbar';
import EntryBrowser from '$features/entries/components/EntryBrowser';
import {
  EditorPlace,
  type EntryType,
  NEW_ENTRY,
} from '$features/entries/entry.types';
import { matchesQuery } from '$features/entries/entry.utils';
import useClearingDialog from '$features/entries/hooks/useClearingDialog';
import useOpenEntry from '$features/entries/hooks/useOpenEntry';
import useReport from '$hooks/useReport';
import { useTranslator } from '$i18n/translator';
import { toKeptError } from '$lib/page/run-in-page';
import type { SiteTargetType } from '$lib/site/site.utils';
import type { StorageArea, StorageChangeType } from '$lib/storage/page-storage';
import type { StorageItemType } from '$lib/transfer/transfer.types';

import ItemEditor, { type ItemDraftType } from './ItemEditor';

type ItemBrowserPropsType = ToolbarActionsType & {
  area: StorageArea;
  elsewhere?: ReactNode;
  isKept: boolean;
  items: StorageItemType[];
  target: SiteTargetType;
};

// ! An empty string is a valid key, and no valid id for the list.
const toEntryId = (key: string): string => `key:${key}`;

const toEntries = (items: StorageItemType[], gone: StorageItemType | null): EntryType[] => {
  const entries = items.map(({
    key,
    value,
  }): EntryType => ({
    id: toEntryId(key),
    name: key,
    value,
  }));

  if (gone) {
    entries.push({
      id: toEntryId(gone.key),
      isGone: true,
      name: gone.key,
      value: gone.value,
    });
  }

  return entries.toSorted((first, second) => first.name.localeCompare(second.name));
};

const ItemBrowser = ({
  area,
  elsewhere,
  isKept,
  items,
  target,
  ...actions
}: ItemBrowserPropsType) => {
  const {
    confirm,
    engine,
  } = useApp();
  const {
    rich,
    text,
  } = useTranslator();
  const {
    done,
    run,
  } = useReport();
  const {
    leave,
  } = useLeaveGuard();
  const client = useQueryClient();
  const {
    host,
    origin,
  } = target.site;
  const storage = {
    area,
    origin,
    tabId: target.tabId,
  };
  const byId = useMemo(() => new Map(items.map((item) => [
    toEntryId(item.key),
    item,
  ])), [
    items,
  ]);
  const {
    close,
    draftOf,
    gone,
    open,
    setOpen,
  } = useOpenEntry<StorageItemType, ItemDraftType>(byId);
  const entries = useMemo(() => toEntries(items, gone), [
    gone,
    items,
  ]);
  const refresh = (): Promise<void> => client.invalidateQueries({
    queryKey: [
      QueryKey.ITEMS,
    ],
  });

  const write = (name: string, action: () => Promise<void>): Promise<boolean> => run(name, async () => {
    try {
      await action();
    } catch (e: unknown) {
      throw isKept ? toKeptError(e) : e;
    }
  });

  const save = async (item: StorageItemType, place: EditorPlace, previousKey?: string): Promise<void> => {
    if (await write('Saving a storage item', () => engine.saveItem(storage, item, previousKey))) {
      await refresh();
      setOpen(place === EditorPlace.PANE ? toEntryId(item.key) : null);
      done(
        open === NEW_ENTRY ? 'toast.keyAdded.title' : 'toast.keySaved.title',
        rich('toast.saved.text', {
          name: item.key,
          site: host,
        }),
      );
    }
  };

  const askDeletion = ({
    key,
  }: StorageItemType): void => {
    confirm({
      description: rich('dialog.delete.text', {
        name: key,
        site: host,
      }),
      icon: Trash,
      label: text('action.delete'),
      pendingLabel: text('action.deleting'),
      run: async () => {
        const isDeleted = await write('Deleting a storage item', () => engine.changeItems(storage, {
          removed: [
            key,
          ],
        }));

        if (isDeleted) {
          close(toEntryId(key));
          await refresh();
          done('toast.keyDeleted.title', rich('toast.deleted.text', {
            name: key,
            site: host,
          }));
        }

        return isDeleted;
      },
      title: text('dialog.deleteKey.title'),
    });
  };

  const toClearing = (count: number, change: StorageChangeType, description: ReactNode) => ({
    description,
    run: async () => {
      const isCleared = await write('Emptying a storage', () => engine.changeItems(storage, change));

      if (isCleared) {
        setOpen(null);
        await refresh();
        done('toast.cleared.title', rich('toast.cleared.text', {
          count,
          site: host,
        }));
      }

      return isCleared;
    },
  });

  const confirmClearing = useClearingDialog();

  const askClearing = (): void => {
    const found = items.filter(({
      key,
      value,
    }) => matchesQuery({
      name: key,
      value,
    }, actions.query));
    const isHiding = found.length < items.length;
    const everything = toClearing(items.length, {
      replace: true,
    }, rich(isHiding ? 'dialog.clearKeys.text' : 'dialog.clearAllKeys.text', {
      area: text(AREA_LABELS[area]),
      count: items.length,
      site: host,
    }));

    confirmClearing({
      action: everything,
      count: items.length,
    }, found.length > 0 && isHiding
      ? {
          action: toClearing(found.length, {
            removed: found.map(({
              key,
            }) => key),
          }, rich('dialog.clearResults.text', {
            count: found.length,
            site: host,
          })),
          count: found.length,
        }
      : null);
  };

  const renderEditor = (id: string | typeof NEW_ENTRY, place: EditorPlace): ReactNode => {
    const cancel = (): void => {
      setOpen(null);
    };

    if (id === NEW_ENTRY) {
      return (
        <ItemEditor
          isGone={false}
          isInline={place === EditorPlace.ROW}
          isNew={true}
          item={{
            key: '',
            value: '',
          }}
          key="new"
          onCancel={cancel}
          onSave={(item) => save(item, place)}
          store={draftOf(id)}
        />
      );
    }

    const saved = byId.get(id);
    const item = saved ?? gone;

    return item && (
      <ItemEditor
        isGone={saved === undefined}
        isInline={place === EditorPlace.ROW}
        isNew={false}
        item={item}
        key={id}
        onCancel={cancel}
        onDelete={saved && (() => {
          askDeletion(saved);
        })}
        onSave={(next) => save(next, place, saved?.key)}
        store={draftOf(id)}
      />
    );
  };

  return (
    <EntryBrowser
      addLabel={text('list.addKey')}
      elsewhere={elsewhere}
      empty={<EmptyState icon={HardDrive} text={text('list.empty.text')} title={text('list.empty.title')} />}
      entries={entries}
      onDelete={(id) => {
        const item = byId.get(id);

        if (item) {
          askDeletion(item);
        }
      }}
      onOpen={setOpen}
      open={open}
      query={actions.query}
      renderEditor={renderEditor}
      toolbar={(
        <BrowserToolbar
          {...actions}
          addLabel={text('list.addKey')}
          onAdd={() => {
            leave(() => {
              setOpen(NEW_ENTRY);
            });
          }}
          onClear={askClearing}
          searchLabel={text('search.label')}
          searchPlaceholder={text('search.placeholder')}
          total={items.length}
        />
      )}
    />
  );
};

export default ItemBrowser;
