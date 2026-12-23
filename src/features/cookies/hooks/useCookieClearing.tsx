import { useQueryClient } from '@tanstack/react-query';
import type { ReactNode } from 'react';

import type { ConfirmedActionType } from '$components/common/ConfirmDialog';
import { useApp } from '$features/app/app.context';
import { QueryKey } from '$features/app/query-keys.constants';
import useReport from '$hooks/useReport';
import useStorageItem from '$hooks/useStorageItem';
import { useTranslator } from '$i18n/translator';
import type { CookieType } from '$lib/cookies/cookie.types';
import {
  type CookieLockType,
  locksItem,
  toLockTest,
} from '$lib/locks/locks';

const NO_LOCKS: CookieLockType[] = [];

type ClearingTextType = `dialog.${'clearCookies' | 'clearResults' | 'deleteSite'}.text`;

type ClearingDetailsType = {
  onCleared?: () => void;
  site: string;
  textKey: ClearingTextType;
};

type CookieClearingType = {
  isLocked: (cookie: CookieType) => boolean;
  locks: CookieLockType[];
  refresh: () => Promise<void>;
  toClearing: (cookies: CookieType[], details: ClearingDetailsType) => ConfirmedActionType;
};

const useCookieClearing = (storeId: string): CookieClearingType => {
  const {
    engine,
  } = useApp();
  const {
    rich,
    text,
  } = useTranslator();
  const {
    done,
    run,
    warn,
  } = useReport();
  const client = useQueryClient();
  const locks = useStorageItem(locksItem) ?? NO_LOCKS;
  const isLocked = toLockTest(locks, storeId);

  const refresh = async (): Promise<void> => {
    await Promise.all([
      QueryKey.COOKIES,
      QueryKey.STORE_COOKIES,
    ].map((key) => client.invalidateQueries({
      queryKey: [
        key,
      ],
    })));
  };

  const describe = (count: number, locked: number, site: string, textKey: ClearingTextType): ReactNode => count === 0
    ? <p>{text('dialog.allLocked.text')}</p>
    : (
        <>
          <p>
            {rich(textKey, {
              count,
              site,
            })}
          </p>
          {locked > 0 && (
            <p>
              {rich('dialog.clearLocked.text', {
                count: locked,
              })}
            </p>
          )}
        </>
      );

  return {
    isLocked,
    locks,
    refresh,
    toClearing: (cookies, {
      onCleared,
      site,
      textKey,
    }) => {
      const lockedCount = cookies.filter(isLocked).length;
      const count = cookies.length - lockedCount;

      return {
        description: describe(count, lockedCount, site, textKey),
        isBlocked: count === 0,
        run: () => run('Deleting cookies', async () => {
          const {
            deleted,
            failed,
            locked,
          } = await engine.clearCookies(cookies, storeId);

          onCleared?.();
          await refresh();

          const cleared = locked > 0
            ? rich('toast.clearedLocked.text', {
                count: deleted,
                locked,
                site,
              })
            : rich('toast.cleared.text', {
                count: deleted,
                site,
              });

          if (failed > 0) {
            const partial = (
              <>
                <p>
                  {rich('toast.clearedFailed.text', {
                    count: failed,
                  })}
                </p>
                <p>{cleared}</p>
              </>
            );

            warn('toast.cleared.title', partial);
          } else {
            done('toast.cleared.title', cleared);
          }
        }),
      };
    },
  };
};

export default useCookieClearing;
