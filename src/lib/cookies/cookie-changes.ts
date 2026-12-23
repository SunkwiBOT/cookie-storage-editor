import {
  addLock,
  locksItem,
  moveLock,
  putBackLocks,
  toLockId,
  toLockTest,
  unlockCookie,
} from '$lib/locks/locks';

import type { CookieType } from './cookie.types';
import {
  completeCookie,
  deleteCookie,
  saveCookie,
  type SaveCookieOptionsType,
  toStoredCookie,
} from './cookies';

// ! The lock takes the new value first, or it would undo the change.
export const saveUserCookie = async (edited: CookieType, options: SaveCookieOptionsType): Promise<CookieType> => {
  const {
    previous,
    storeId,
  } = options;
  const cookie = previous ? toStoredCookie(edited) : await completeCookie(edited);
  const id = toLockId(cookie, storeId);
  const previousId = toLockId(previous ?? cookie, storeId);
  const locks = await locksItem.getValue();
  const own = locks.find((lock) => lock.id === previousId);
  const replaced = locks.find((lock) => lock.id === id);
  const moved = own ?? replaced;

  if (!moved) {
    return saveCookie(cookie, options);
  }

  await moveLock(moved.id, cookie, storeId);

  try {
    const saved = await saveCookie(cookie, options);

    await moveLock(id, saved, storeId);

    return saved;
  } catch (e: unknown) {
    await putBackLocks(id, replaced && replaced !== moved
      ? [
          moved,
          replaced,
        ]
      : [
          moved,
        ]);

    throw e;
  }
};

export const deleteUserCookie = async (cookie: CookieType, storeId: string): Promise<void> => {
  const id = toLockId(cookie, storeId);
  const lock = (await locksItem.getValue()).find((candidate) => candidate.id === id);

  await unlockCookie(id);

  try {
    await deleteCookie(cookie, storeId);
  } catch (e: unknown) {
    if (lock) {
      await addLock(lock);
    }

    throw e;
  }
};

const BATCH_SIZE = 20;

export const forEachCookie = async <Cookie>(
  cookies: Cookie[],
  action: (cookie: Cookie) => Promise<unknown>,
): Promise<{
  cookie: Cookie;
  reason: unknown;
}[]> => {
  const failures: {
    cookie: Cookie;
    reason: unknown;
  }[] = [];

  for (let start = 0; start < cookies.length; start += BATCH_SIZE) {
    const batch = cookies.slice(start, start + BATCH_SIZE);
    const results = await Promise.allSettled(batch.map((cookie) => action(cookie)));

    for (const [
      index,
      result,
    ] of results.entries()) {
      const cookie = batch[index];

      if (result.status === 'rejected' && cookie !== undefined) {
        failures.push({
          cookie,
          reason: result.reason,
        });
      }
    }
  }

  return failures;
};

type DeletedCookiesType = {
  deleted: number;
  locked: number;
  refused: CookieType[];
};

export const deleteUnlockedCookies = async (cookies: CookieType[], storeId: string): Promise<DeletedCookiesType> => {
  const isKept = toLockTest(await locksItem.getValue(), storeId);
  const deletable = cookies.filter((cookie) => !isKept(cookie));
  const failures = await forEachCookie(deletable, (cookie) => deleteCookie(cookie, storeId));

  return {
    deleted: deletable.length - failures.length,
    locked: cookies.length - deletable.length,
    refused: failures.map(({
      cookie,
    }) => cookie),
  };
};

export type ClearedCookiesType = Pick<DeletedCookiesType, 'deleted' | 'locked'> & {
  failed: number;
};

export const clearCookies = async (cookies: CookieType[], storeId: string): Promise<ClearedCookiesType> => {
  const {
    refused,
    ...counts
  } = await deleteUnlockedCookies(cookies, storeId);

  return {
    ...counts,
    failed: refused.length,
  };
};
