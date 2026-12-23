import { Cookie, Trash } from 'lucide-react';
import { type ReactNode, useMemo } from 'react';

import EmptyState from '$components/common/EmptyState';
import { useApp } from '$features/app/app.context';
import { useLeaveGuard } from '$features/app/leave-guard.context';
import BrowserToolbar, { type ToolbarActionsType } from '$features/entries/components/BrowserToolbar';
import EntryBrowser from '$features/entries/components/EntryBrowser';
import { EditorPlace, NEW_ENTRY } from '$features/entries/entry.types';
import { matchesQuery } from '$features/entries/entry.utils';
import useClearingDialog from '$features/entries/hooks/useClearingDialog';
import useOpenEntry from '$features/entries/hooks/useOpenEntry';
import useReport from '$hooks/useReport';
import { useTranslator } from '$i18n/translator';
import type { CookieType } from '$lib/cookies/cookie.types';
import { toCookieKey } from '$lib/cookies/cookie-key.utils';
import { toLockId } from '$lib/locks/locks';

import { readPartition, toCookieEntries } from '../cookie-entries.utils';
import { type CookieDraftType, createCookie } from '../cookie-form.utils';
import useCookieClearing from '../hooks/useCookieClearing';
import CookieEditor from './CookieEditor';

type CookieBrowserPropsType = ToolbarActionsType & {
  cookies: CookieType[];
  elsewhere?: ReactNode;
  host: string;
  isPrivate: boolean;
  isSecure: boolean;
  storeId: string;
};

const CookieBrowser = ({
  cookies,
  elsewhere,
  host,
  isPrivate,
  isSecure,
  storeId,
  ...actions
}: CookieBrowserPropsType) => {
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
  const {
    isLocked,
    locks,
    refresh,
    toClearing,
  } = useCookieClearing(storeId);
  const byId = useMemo(() => new Map(cookies.map((cookie) => [
    toCookieKey(cookie),
    cookie,
  ])), [
    cookies,
  ]);
  const {
    close,
    draftOf,
    gone,
    open,
    setOpen,
  } = useOpenEntry<CookieType, CookieDraftType>(byId);
  const entries = useMemo(() => toCookieEntries(cookies, {
    gone,
    host,
    locks,
    storeId,
  }), [
    cookies,
    gone,
    host,
    locks,
    storeId,
  ]);

  const save = async (cookie: CookieType, place: EditorPlace, previous?: CookieType): Promise<void> => {
    let saved = cookie;
    const isSaved = await run('Saving a cookie', async () => {
      saved = await engine.saveUserCookie(cookie, {
        overwrite: false,
        previous,
        storeId,
      });
    });

    if (isSaved) {
      await refresh();
      setOpen(place === EditorPlace.PANE ? toCookieKey(saved) : null);
      done(open === NEW_ENTRY ? 'toast.cookieAdded.title' : 'toast.cookieSaved.title', rich('toast.saved.text', {
        name: saved.name,
        site: host,
      }));
    }
  };

  const askDeletion = (cookie: CookieType): void => {
    const {
      name,
    } = cookie;
    const partition = readPartition(cookie);

    confirm({
      description: (
        <>
          <p>
            {rich(isLocked(cookie) ? 'dialog.deleteLocked.text' : 'dialog.delete.text', {
              name,
              site: host,
            })}
          </p>
          {partition !== undefined && (
            <p>
              {rich('field.partition', {
                site: partition,
              })}
            </p>
          )}
        </>
      ),
      icon: Trash,
      label: text('action.delete'),
      pendingLabel: text('action.deleting'),
      run: async () => {
        const isDeleted = await run('Deleting a cookie', () => engine.deleteUserCookie(cookie, storeId));

        if (isDeleted) {
          close(toCookieKey(cookie));
          await refresh();
          done('toast.cookieDeleted.title', rich('toast.deleted.text', {
            name,
            site: host,
          }));
        }

        return isDeleted;
      },
      title: text('dialog.deleteCookie.title'),
    });
  };

  const confirmClearing = useClearingDialog();

  const askClearing = (): void => {
    const found = cookies.filter((cookie) => matchesQuery(cookie, actions.query));
    const isHiding = found.length < cookies.length;

    const onCleared = (): void => {
      setOpen(null);
    };

    const everything = toClearing(cookies, {
      onCleared,
      site: host,
      textKey: isHiding ? 'dialog.clearCookies.text' : 'dialog.deleteSite.text',
    });

    confirmClearing({
      action: everything,
      count: cookies.length,
    }, found.length > 0 && isHiding
      ? {
          action: toClearing(found, {
            onCleared,
            site: host,
            textKey: 'dialog.clearResults.text',
          }),
          count: found.length,
        }
      : null);
  };

  const toggleLock = async (cookie: CookieType): Promise<void> => {
    const {
      name,
    } = cookie;
    const wasLocked = isLocked(cookie);
    const isDone = await run('Locking a cookie', () => wasLocked
      ? engine.unlockCookie(toLockId(cookie, storeId))
      : engine.lockCookie(cookie, storeId));

    if (isDone) {
      done(wasLocked ? 'toast.unlocked.title' : 'toast.locked.title', rich(wasLocked ? 'toast.unlocked.text' : 'toast.locked.text', {
        name,
      }));
    }
  };

  const withCookie = (id: string, action: (cookie: CookieType) => void): void => {
    const cookie = byId.get(id);

    if (cookie) {
      action(cookie);
    }
  };

  const renderEditor = (id: string | typeof NEW_ENTRY, place: EditorPlace): ReactNode => {
    const cancel = (): void => {
      setOpen(null);
    };

    if (id === NEW_ENTRY) {
      return (
        <CookieEditor
          cookie={createCookie(host, isSecure)}
          isGone={false}
          isInline={place === EditorPlace.ROW}
          isNew={true}
          key="new"
          onCancel={cancel}
          onSave={(cookie) => save(cookie, place)}
          store={draftOf(id)}
        />
      );
    }

    const saved = byId.get(id);
    const cookie = saved ?? gone;

    return cookie && (
      <CookieEditor
        cookie={cookie}
        isGone={saved === undefined}
        isInline={place === EditorPlace.ROW}
        isNew={false}
        key={id}
        onCancel={cancel}
        onDelete={saved && (() => {
          askDeletion(saved);
        })}
        onSave={(next) => save(next, place, saved)}
        store={draftOf(id)}
      />
    );
  };

  return (
    <EntryBrowser
      addLabel={text('list.addCookie')}
      elsewhere={elsewhere}
      empty={<EmptyState icon={Cookie} text={text('list.empty.text')} title={text('list.empty.title')} />}
      entries={entries}
      onDelete={(id) => {
        withCookie(id, askDeletion);
      }}
      onOpen={setOpen}
      onToggleLock={isPrivate
        ? undefined
        : (id) => {
            withCookie(id, (cookie) => {
              void toggleLock(cookie);
            });
          }}
      open={open}
      query={actions.query}
      renderEditor={renderEditor}
      toolbar={(
        <BrowserToolbar
          {...actions}
          addLabel={text('list.addCookie')}
          onAdd={() => {
            leave(() => {
              setOpen(NEW_ENTRY);
            });
          }}
          onClear={askClearing}
          searchLabel={text('search.label')}
          searchPlaceholder={text('search.placeholder')}
          total={cookies.length}
        />
      )}
    />
  );
};

export default CookieBrowser;
