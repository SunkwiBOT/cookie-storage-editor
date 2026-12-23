import { useQueryClient } from '@tanstack/react-query';
import {
  Archive,
  Database,
  MousePointerClick,
  Trash,
} from 'lucide-react';
import { useState } from 'react';

import CutText from '$components/common/CutText';
import EmptyState from '$components/common/EmptyState';
import IconButton, { IconButtonTone } from '$components/common/IconButton';
import PageHeading from '$components/common/PageHeading';
import ScrollArea from '$components/common/ScrollArea';
import { useApp } from '$features/app/app.context';
import { QueryKey } from '$features/app/query-keys.constants';
import useIsWide from '$hooks/useIsWide';
import useReport from '$hooks/useReport';
import useRowFocus from '$hooks/useRowFocus';
import useStableFirst from '$hooks/useStableFirst';
import { type MessageKeyType, useTranslator } from '$i18n/translator';
import { CollectionKind, type CollectionType } from '$lib/databases/collection.types';
import type { DeletionTargetType } from '$lib/databases/page-databases';
import { LayoutSetting } from '$lib/settings/settings';
import type { SiteTargetType } from '$lib/site/site.utils';

import RecordList from './RecordList';

const toId = ({
  database,
  name,
}: CollectionType): string => JSON.stringify([
  database ?? null,
  name ?? null,
]);

type CollectionBrowserPropsType = {
  collections: CollectionType[];
  kind: CollectionKind;
  target: SiteTargetType;
};

const CollectionBrowser = ({
  collections,
  kind,
  target,
}: CollectionBrowserPropsType) => {
  const {
    confirm,
    engine,
    settings,
  } = useApp();
  const {
    rich,
    text,
  } = useTranslator();
  const {
    done,
    run,
  } = useReport();
  const client = useQueryClient();
  const [
    ref,
    isWide,
  ] = useIsWide<HTMLDivElement>();
  const [
    openId,
    setOpenId,
  ] = useState<string | null>(null);
  const isCache = kind === CollectionKind.CACHE;
  const hasPanes = settings.layout === LayoutSetting.PANES && isWide;
  const stores = collections.filter(({
    name,
  }) => name !== undefined);
  const first = useStableFirst(stores, toId);
  const open = stores.find((collection) => toId(collection) === openId) ?? (hasPanes ? first : undefined);
  const databases = [
    ...new Set(collections.map(({
      database,
    }) => database)),
  ];
  const {
    host,
    origin,
  } = target.site;
  const {
    focusedId,
    listProps,
  } = useRowFocus(hasPanes);
  const rowIds = [
    ...databases.filter((database) => database !== undefined),
    ...collections.map(toId),
  ];
  const stop = [
    focusedId,
    open && toId(open),
  ].find((id) => typeof id === 'string' && rowIds.includes(id)) ?? rowIds[0];
  const tabIndexOf = (rowId: string): -1 | undefined => hasPanes && rowId !== stop ? -1 : undefined;

  const askDeletion = (
    {
      collection,
      recordId,
    }: Pick<DeletionTargetType, 'collection' | 'recordId'>,
    name: string,
    title: MessageKeyType,
  ): void => {
    const isEmptying = title === 'dialog.emptyStore.title';

    confirm({
      description: rich(recordId === undefined ? 'dialog.collection.text' : 'dialog.delete.text', {
        name,
        site: host,
      }),
      icon: Trash,
      label: text(isEmptying ? 'action.empty' : 'action.delete'),
      pendingLabel: text('action.deleting'),
      run: async () => {
        const isDeleted = await run('Deleting from a database', () => engine.deleteRecords({
          collection,
          origin,
          recordId,
          tabId: target.tabId,
        }));

        // ! After a failure too: a database in use goes away on its own once the page lets go of it.
        await Promise.all([
          QueryKey.COLLECTIONS,
          QueryKey.RECORDS,
        ].map((key) => client.invalidateQueries({
          queryKey: [
            key,
          ],
        })));

        if (isDeleted) {
          done('toast.cleared.title', rich('toast.deleted.text', {
            name,
            site: host,
          }));
        }

        return isDeleted;
      },
      title: text(title),
    });
  };

  if (collections.length === 0) {
    return (
      <div className="flex-1" ref={ref}>
        <EmptyState
          icon={isCache ? Archive : Database}
          text={text(isCache ? 'caches.empty.text' : 'databases.empty.text')}
          title={text(isCache ? 'caches.empty.title' : 'databases.empty.title')}
        />
      </div>
    );
  }

  const records = open && (
    <RecordList
      collection={open}
      key={toId(open)}
      onDelete={(recordId, label) => {
        askDeletion({
          collection: open,
          recordId,
        }, label, 'dialog.deleteRecord.title');
      }}
      target={target}
    />
  );

  if (open && !hasPanes) {
    return (
      <div className="flex min-h-0 flex-1 flex-col" ref={ref}>
        <PageHeading
          onBack={() => {
            setOpenId(null);
          }}
          title={open.name ?? ''}
        />
        <ScrollArea className="flex-1">{records}</ScrollArea>
      </div>
    );
  }

  return (
    <div className="flex min-h-0 flex-1" ref={ref}>
      <ScrollArea className={hasPanes ? 'w-78 shrink-0 border-r' : 'flex-1'}>
        <div {...listProps}>
          {databases.map((database) => (
            <section key={database ?? ''}>
              {database !== undefined && (
                <div className="sticky top-0 z-10 flex items-center gap-2 border-b bg-muted py-0.5 pr-1.5 pl-3.5" data-row={database}>
                  <Database aria-hidden={true} className="size-3.5 shrink-0" />
                  <h2 className="min-w-0 flex-1 text-[13px] font-semibold"><CutText>{database}</CutText></h2>
                  <IconButton
                    className="size-7"
                    icon={Trash}
                    label={text('records.deleteDatabase')}
                    onClick={() => {
                      askDeletion({
                        collection: {
                          database,
                        },
                      }, database, 'dialog.deleteDatabase.title');
                    }}
                    tabIndex={tabIndexOf(database)}
                    target={database}
                    tone={IconButtonTone.DANGER}
                  />
                </div>
              )}
              <ul>
                {collections.filter((collection) => collection.database === database).map((collection) => {
                  const {
                    count,
                    isUnreadable,
                    name,
                  } = collection;
                  const id = toId(collection);

                  return name === undefined
                    ? <li className="border-b px-3.5 py-1.5 text-[13px] text-muted-foreground" key={id}>{text(isUnreadable ? 'databases.unreadable' : 'databases.noStore')}</li>
                    : (
                        <li
                          className="flex items-center border-b focus-within:bg-hover hover:bg-hover data-open:bg-selected"
                          data-open={(hasPanes && open && id === toId(open)) || undefined}
                          data-row={id}
                          key={id}
                        >
                          <button
                            className="flex min-w-0 flex-1 items-center gap-3 py-1.5 pl-3.5 text-left text-[13px] focus-visible:-outline-offset-2"
                            onClick={() => {
                              setOpenId(id);
                            }}
                            tabIndex={tabIndexOf(id)}
                            type="button"
                          >
                            <CutText className="flex-1 font-semibold">{name}</CutText>
                            <span className="text-muted-foreground">
                              {isUnreadable
                                ? text('databases.unreadable')
                                : rich('records.count', {
                                    count,
                                  })}
                            </span>
                          </button>
                          <IconButton
                            className="mx-1.5 size-7"
                            disabled={!isCache && count === 0 && !isUnreadable}
                            icon={Trash}
                            label={text(isCache ? 'records.deleteCache' : 'action.empty')}
                            onClick={() => {
                              askDeletion({
                                collection,
                              }, name, isCache ? 'dialog.deleteCache.title' : 'dialog.emptyStore.title');
                            }}
                            tabIndex={tabIndexOf(id)}
                            target={name}
                            tone={IconButtonTone.DANGER}
                          />
                        </li>
                      );
                })}
              </ul>
            </section>
          ))}
        </div>
      </ScrollArea>
      {hasPanes && (
        <ScrollArea className="min-w-0 flex-1">
          {records ?? <EmptyState icon={MousePointerClick} text={text('list.select.text')} title={text('list.select.title')} />}
        </ScrollArea>
      )}
    </div>
  );
};

export default CollectionBrowser;
