import { hasAccess } from '$lib/access/access';
import { type ClearedCookiesType, deleteUnlockedCookies } from '$lib/cookies/cookie-changes';
import { listSiteCookies } from '$lib/cookies/site-cookies';
import { deleteFromCache, listCacheNames } from '$lib/databases/cache-storage';
import {
  deleteDatabase,
  isDatabaseHeld,
  listDatabaseNames,
} from '$lib/databases/indexed-db';
import { locksItem, toLockTest } from '$lib/locks/locks';
import { logError } from '$lib/log.utils';
import { silencePage } from '$lib/page/reload-page';
import {
  PageError,
  PageFailure,
  type PageTargetType,
} from '$lib/page/run-in-page';
import { changeAreas, readStorages } from '$lib/storage/page-storage';
import type { SiteDataType } from '$lib/transfer/transfer.types';

import { type SettledSiteType, settleSite } from './settle-site';
import {
  type SiteTargetType,
  toOriginPatterns,
  toPageTarget,
} from './site.utils';
import { readSiteActivity } from './site-activity';

export type SiteContentCountType = {
  caches: number;
  // ! `null` without access to them: they are kept.
  cookies: {
    deletable: number;
    locked: number;
  } | null;
  // ! `null` while the browser cannot list them.
  databases: number | null;
  localStorage: number;
  sessionStorage: number;
};

type ClearedSiteType = Pick<SettledSiteType, 'returned'> & {
  cookies: ClearedCookiesType;
  // ! The browser deletes them once the other tabs of the site let go of them.
  heldDatabases: number;
  incomplete: {
    caches: boolean;
    databases: boolean;
  };
  otherTabs: number;
};

const EMPTY_SITE: SiteDataType = {
  cookies: [],
  localStorage: [],
  sessionStorage: [],
};

export const countSiteContent = async (target: SiteTargetType): Promise<SiteContentCountType> => {
  const page = toPageTarget(target);
  const [
    {
      localStorage,
      sessionStorage,
    },
    databases,
    caches,
    cookies,
    locks,
  ] = await Promise.all([
    readStorages(page),
    listDatabaseNames(page),
    listCacheNames(page),
    hasAccess(toOriginPatterns(target.site)).then((isAllowed) => isAllowed ? listSiteCookies(target) : null),
    locksItem.getValue(),
  ]);
  const locked = cookies?.filter(toLockTest(locks, target.storeId)).length ?? 0;

  return {
    caches: caches.length,
    cookies: cookies && {
      deletable: cookies.length - locked,
      locked,
    },
    databases: databases && databases.length,
    localStorage: localStorage.length,
    sessionStorage: sessionStorage.length,
  };
};

type DeletionType = {
  held: string[];
  isIncomplete: boolean;
};

const deleteAll = async (
  list: () => Promise<string[] | null>,
  remove: (name: string) => Promise<void>,
): Promise<DeletionType> => {
  const held: string[] = [];
  let isIncomplete = false;

  const removeOne = async (name: string): Promise<void> => {
    try {
      await remove(name);
    } catch (e: unknown) {
      if (e instanceof PageError && e.failure === PageFailure.IN_USE) {
        held.push(name);
      } else {
        throw e;
      }
    }
  };

  try {
    const names = await list();
    const results = await Promise.allSettled((names ?? []).map(removeOne));

    isIncomplete = names === null;

    for (const result of results) {
      if (result.status === 'rejected') {
        isIncomplete = true;
        logError('Deleting everything a site saved', result.reason);
      }
    }
  } catch (e: unknown) {
    // ! The page went elsewhere: what was deleted stays so, and the cookies can still be deleted.
    if (!(e instanceof PageError)) {
      throw e;
    }

    isIncomplete = true;
  }

  return {
    held,
    isIncomplete,
  };
};

const countHeldDatabases = async (page: PageTargetType, names: string[]): Promise<number> => {
  try {
    const states = await Promise.all(names.map((name) => isDatabaseHeld(page, name)));

    return states.filter(Boolean).length;
  } catch (e: unknown) {
    // ! Emptied, a site often leads to its sign-in page, on another origin: nothing more can be read there.
    if (!(e instanceof PageError)) {
      throw e;
    }

    return 0;
  }
};

// ! The storages go first: on another site than the one asked for, nothing at all is deleted.
export const clearSite = async (target: SiteTargetType): Promise<ClearedSiteType> => {
  const page = toPageTarget(target);

  // ! A page that blocks its storage stays untouched.
  const [
    activity,
  ] = await Promise.all([
    readSiteActivity(target),
    readStorages(page),
  ]);
  const isPageSilent = await silencePage(page);
  const storages = await readStorages(page);

  await changeAreas(page, {
    localStorage: {
      replace: true,
    },
    sessionStorage: {
      replace: true,
    },
  });

  const [
    databases,
    caches,
  ] = await Promise.all([
    deleteAll(() => listDatabaseNames(page), (name) => deleteDatabase(page, name)),
    deleteAll(() => listCacheNames(page), (name) => deleteFromCache(page, name, null)),
  ]);
  const formerCookies = await listSiteCookies(target);
  const {
    refused,
    ...cookies
  } = await deleteUnlockedCookies(formerCookies, target.storeId);
  const {
    failedCookies,
    returned,
  } = await settleSite(target, {
    activity,
    former: {
      ...storages,
      cookies: formerCookies,
    },
    isPageSilent,
    refused,
    wanted: EMPTY_SITE,
  });

  return {
    cookies: {
      ...cookies,
      failed: failedCookies,
    },
    heldDatabases: await countHeldDatabases(page, databases.held),
    incomplete: {
      caches: caches.isIncomplete,
      databases: databases.isIncomplete,
    },
    otherTabs: activity.otherTabs,
    returned,
  };
};
