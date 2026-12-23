import { type Browser } from 'wxt/browser';
import { storage } from 'wxt/utils/storage';

import type { CookieType } from '$lib/cookies/cookie.types';
import type { CookieIdentityType } from '$lib/cookies/cookie-identity.utils';
import { toCookieKey } from '$lib/cookies/cookie-key.utils';
import { isExpired } from '$lib/cookies/cookie-validation.utils';
import {
  findCookie,
  fromBrowserCookie,
  setCookie,
} from '$lib/cookies/cookies';
import { logError } from '$lib/log.utils';
import { PageError, PageFailure } from '$lib/page/run-in-page';
import { isPrivateStore } from '$lib/tab/tab';
import { seal, unseal } from '$lib/vault/vault';

export enum LockStatus {
  ACTIVE = 'active',
  PAUSED = 'paused',
  // ! Its value can no longer be decrypted: there is nothing to put back.
  UNREADABLE = 'unreadable',
}

type LockedCookieType = Omit<CookieType, 'value'>;

export type CookieLockType = {
  cookie: LockedCookieType;
  id: string;
  sealedValue: string;
  status: LockStatus;
  storeId: string;
};

export const locksItem = storage.defineItem<CookieLockType[]>('local:cookie-locks', {
  fallback: [],
});

export const toLockId = (cookie: CookieIdentityType, storeId: string): string => `${storeId}:${toCookieKey(cookie)}`;

export const toLockTest = (locks: CookieLockType[], storeId: string): (cookie: CookieIdentityType) => boolean => {
  const ids = new Set(locks.map(({
    id,
  }) => id));

  return (cookie) => ids.has(toLockId(cookie, storeId));
};

const LOCKS_CHANGE = 'cookie-locks';

// ! The list is read and written back whole: one change at a time, whichever page asks.
const changeLocks = async (change: (locks: CookieLockType[]) => CookieLockType[]): Promise<void> => {
  await navigator.locks.request(LOCKS_CHANGE, async () => {
    await locksItem.setValue(change(await locksItem.getValue()));
  });
};

const withoutValue = ({
  value: _,
  ...cookie
}: CookieType): LockedCookieType => cookie;

// ! All that decides where and how the value is written: read from a lock altered since, it opens nothing.
const toOwner = (cookie: LockedCookieType, storeId: string): string => JSON.stringify([
  toLockId(cookie, storeId),
  cookie.expirationDate ?? null,
  cookie.httpOnly,
  cookie.sameSite,
  cookie.secure,
]);

const toLock = async (cookie: CookieType, storeId: string): Promise<CookieLockType> => ({
  cookie: withoutValue(cookie),
  id: toLockId(cookie, storeId),
  sealedValue: await seal(cookie.value, toOwner(cookie, storeId)),
  status: LockStatus.ACTIVE,
  storeId,
});

export const addLock = (added: CookieLockType): Promise<void> => changeLocks((locks) => [
  ...locks.filter(({
    id,
  }) => id !== added.id),
  added,
]);

// ! A lock is written to disk, where nothing of a private window may go.
export const lockCookie = async (cookie: CookieType, storeId: string): Promise<void> => {
  if (await isPrivateStore(storeId)) {
    throw new PageError(PageFailure.RESTRICTED);
  }

  await addLock(await toLock(cookie, storeId));
};

// ! In one write: never a moment without a lock.
export const moveLock = async (id: string, cookie: CookieType, storeId: string): Promise<void> => {
  const moved = await toLock(cookie, storeId);

  await changeLocks((locks) => locks
    .filter((lock) => lock.id === id || lock.id !== moved.id)
    .map((lock) => lock.id === id ? moved : lock));
};

// ! Whole, as they were: a paused lock put back as active would fight with the site again.
export const putBackLocks = (id: string, former: CookieLockType[]): Promise<void> =>
  changeLocks((locks) => locks.flatMap((lock) => lock.id === id ? former : lock));

export const unlockCookie = (id: string): Promise<void> =>
  changeLocks((locks) => locks.filter((lock) => lock.id !== id));

const sweepLocks = (): Promise<void> => changeLocks((locks) => locks.filter(({
  cookie,
}) => !isExpired(cookie)));

const updateLock = (id: string, update: (lock: CookieLockType) => CookieLockType): Promise<void> =>
  changeLocks((locks) => locks.map((lock) => lock.id === id ? update(lock) : lock));

const MAX_RESTORES = 5;
const RESTORE_WINDOW_MS = 10_000;

// ! One entry per lock: the locks of a site are put back at the same time, and would overwrite a shared one.
const restoresItemOf = (id: string) => storage.defineItem<number[]>(`session:cookie-restores:${id}`, {
  fallback: [],
});

const countRestore = async (id: string): Promise<boolean> => {
  const now = Date.now();
  const restoresItem = restoresItemOf(id);
  const recent = [
    ...await restoresItem.getValue(),
    now,
  ].filter((time) => now - time < RESTORE_WINDOW_MS);

  await restoresItem.setValue(recent);

  return recent.length <= MAX_RESTORES;
};

const readLockedValue = async ({
  cookie,
  id,
  sealedValue,
  storeId,
}: CookieLockType): Promise<string> => {
  try {
    return await unseal(sealedValue, toOwner(cookie, storeId)) as string;
  } catch (e: unknown) {
    if (e instanceof PageError && e.failure === PageFailure.UNDECRYPTABLE) {
      await updateLock(id, (latest) => latest.sealedValue === sealedValue
        ? {
            ...latest,
            status: LockStatus.UNREADABLE,
          }
        : latest);
    }

    throw e;
  }
};

const restoreLockedCookie = async (id: string): Promise<void> => {
  const lock = (await locksItem.getValue()).find((candidate) => candidate.id === id);

  if (lock?.status !== LockStatus.ACTIVE) {
    return;
  }

  const {
    cookie,
    storeId,
  } = lock;
  const [
    current,
    value,
  ] = await Promise.all([
    findCookie(cookie, storeId),
    readLockedValue(lock),
  ]);

  if (current?.value === value) {
    // ! Sites push the expiry back on every visit: the lock follows, or it would restore an outdated date.
    if (current.expirationDate !== cookie.expirationDate) {
      const followed = await toLock(current, storeId);

      await updateLock(id, (latest) => latest.sealedValue === lock.sealedValue ? followed : latest);
    }

    return;
  }

  if (isExpired(cookie)) {
    await unlockCookie(id);

    return;
  }

  if (await countRestore(id)) {
    await setCookie({
      ...cookie,
      value,
    }, storeId);
  } else {
    await updateLock(id, (latest) => ({
      ...latest,
      status: LockStatus.PAUSED,
    }));
  }
};

const queues = new Map<string, Promise<void>>();

const queueRestore = (id: string): Promise<void> => {
  const next = (queues.get(id) ?? Promise.resolve()).then(() => restoreLockedCookie(id));
  const settled = next
    .catch((e: unknown) => {
      logError('Restoring a locked cookie', e);
    })
    .finally(() => {
      if (queues.get(id) === settled) {
        queues.delete(id);
      }
    });

  queues.set(id, settled);

  return next;
};

// ! The browser announces neither an expiry that passed while it was closed, nor what it cleared as it closed.
export const catchUpLocks = async (): Promise<void> => {
  await sweepLocks();
  await Promise.allSettled((await locksItem.getValue()).map(({
    id,
  }) => queueRestore(id)));
};

export const resumeLock = async (id: string): Promise<void> => {
  await restoresItemOf(id).removeValue();
  await updateLock(id, (lock) => ({
    ...lock,
    status: LockStatus.ACTIVE,
  }));
  await queueRestore(id);
};

export const handleCookieChange = ({
  cause,
  cookie,
  removed,
}: Browser.cookies.CookieChangeInfo): void => {
  // ! An overwrite is announced twice, first as this removal.
  if (removed && cause === 'overwrite') {
    return;
  }

  queueRestore(toLockId(fromBrowserCookie(cookie), cookie.storeId)).catch(() => undefined);
};
