import { MousePointerClick, Search } from 'lucide-react';
import {
  type ReactNode,
  useDeferredValue,
  useEffect,
  useMemo,
} from 'react';

import EmptyState from '$components/common/EmptyState';
import PageHeading from '$components/common/PageHeading';
import VirtualList from '$components/common/VirtualList';
import { useApp } from '$features/app/app.context';
import { useLeaveGuard } from '$features/app/leave-guard.context';
import useHandler from '$hooks/useHandler';
import useIsWide from '$hooks/useIsWide';
import useStableFirst from '$hooks/useStableFirst';
import { useTranslator } from '$i18n/translator';
import { LayoutSetting } from '$lib/settings/settings';

import {
  EditorPlace,
  type EntryType,
  NEW_ENTRY,
  type OpenEntryType,
} from '../entry.types';
import { matchesQuery } from '../entry.utils';
import EntryRow from './EntryRow';

const toId = ({
  id,
}: EntryType): string => id;

type EntryBrowserPropsType = {
  addLabel: string;
  elsewhere?: ReactNode;
  empty: ReactNode;
  entries: EntryType[];
  onDelete: (id: string) => void;
  onOpen: (open: OpenEntryType) => void;
  onToggleLock?: (id: string) => void;
  open: OpenEntryType;
  query: string;
  renderEditor: (id: string | typeof NEW_ENTRY, place: EditorPlace) => ReactNode;
  toolbar: ReactNode;
};

const EntryBrowser = ({
  addLabel,
  elsewhere,
  empty,
  entries,
  onDelete,
  onOpen,
  onToggleLock,
  open,
  query,
  renderEditor,
  toolbar,
}: EntryBrowserPropsType) => {
  const {
    settings,
  } = useApp();
  const {
    rich,
    text,
  } = useTranslator();
  const {
    leave,
  } = useLeaveGuard();
  const [
    ref,
    isWide,
  ] = useIsWide<HTMLDivElement>();
  const hasPanes = settings.layout === LayoutSetting.PANES && isWide;
  const deferredQuery = useDeferredValue(query);
  const found = useMemo(() => entries.filter((entry) => matchesQuery(entry, deferredQuery)), [
    deferredQuery,
    entries,
  ]);
  const shown = useMemo(() => typeof open !== 'string' || found.some(({
    id,
  }) => id === open)
    ? found
    : entries.filter((entry) => entry.id === open || matchesQuery(entry, deferredQuery)), [
    deferredQuery,
    entries,
    found,
    open,
  ]);
  const first = useStableFirst(shown, toId);
  const shownOpen = open ?? (hasPanes ? first?.id ?? null : null);
  const isAddingOnPage = shownOpen === NEW_ENTRY && !hasPanes;

  useEffect(() => {
    if (typeof open === 'string' && !hasPanes) {
      ref.current?.querySelector(`[data-entry="${CSS.escape(open)}"]`)?.closest('li')?.scrollIntoView({
        block: 'start',
      });
    }
  }, [
    hasPanes,
    open,
    ref,
  ]);

  const toggle = useHandler((id: string): void => {
    if (id !== shownOpen) {
      leave(() => {
        onOpen(id);
      });
    } else if (!hasPanes) {
      leave(() => {
        onOpen(null);
      });
    }
  });
  const deleteRow = useHandler(onDelete);
  const toggleLock = useHandler((id: string) => onToggleLock?.(id));

  const renderRow = (entry: EntryType, isReachable: boolean): ReactNode => {
    const isOpen = entry.id === shownOpen;

    return (
      <>
        <EntryRow
          entry={entry}
          isOpen={isOpen}
          isReachable={isReachable}
          isUnfolding={!hasPanes}
          onDelete={deleteRow}
          onOpen={toggle}
          onToggleLock={onToggleLock && toggleLock}
        />
        {isOpen && !hasPanes && renderEditor(entry.id, EditorPlace.ROW)}
      </>
    );
  };

  let notice: ReactNode = null;

  if (entries.length === 0) {
    notice = empty;
  } else if (found.length === 0) {
    notice = (
      <EmptyState icon={Search} text={rich('search.none.text', {
        query: deferredQuery,
      })} title={text('search.none.title')}
      >
        {elsewhere}
      </EmptyState>
    );
  }

  const pane = shownOpen === null
    ? <EmptyState icon={MousePointerClick} text={text('list.select.text')} title={text('list.select.title')} />
    : renderEditor(shownOpen, EditorPlace.PANE);

  return (
    <div className="flex min-h-0 flex-1 flex-col" ref={ref}>
      {isAddingOnPage
        ? (
            <>
              <PageHeading
                onBack={() => {
                  leave(() => {
                    onOpen(null);
                  });
                }}
                title={addLabel}
              />
              {renderEditor(NEW_ENTRY, EditorPlace.PAGE)}
            </>
          )
        : (
            <>
              {toolbar}
              <div className="flex min-h-0 flex-1">
                <VirtualList
                  className={hasPanes ? 'w-78 shrink-0 border-r' : 'flex-1'}
                  isSingleStop={hasPanes}
                  isUnfaded={shownOpen !== null && !hasPanes}
                  items={shown}
                  pinnedId={typeof shownOpen === 'string' ? shownOpen : null}
                  renderItem={renderRow}
                >
                  {notice}
                </VirtualList>
                {hasPanes && <div className="flex min-w-0 flex-1 flex-col">{pane}</div>}
              </div>
            </>
          )}
    </div>
  );
};

export default EntryBrowser;
