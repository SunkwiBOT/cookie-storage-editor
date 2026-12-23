import {
  type InjectionType,
  NAVIGATED_ERROR,
  type PageTargetType,
  runInPage,
} from '$lib/page/run-in-page';

import type { CollectionType, RecordPageType } from './collection.types';

const listCacheNamesInPage = async (origin: string, navigatedError: string): Promise<InjectionType<string[]>> => {
  try {
    if (location.origin !== origin) {
      return {
        error: navigatedError,
      };
    }

    return {
      // ! Absent on a page served over plain HTTP.
      result: 'caches' in window ? await caches.keys() : [],
    };
  } catch (e: unknown) {
    return {
      error: e instanceof Error || e instanceof DOMException ? e.name : '',
    };
  }
};

export const listCacheNames = ({
  origin,
  tabId,
}: PageTargetType): Promise<string[]> => runInPage({
  tabId,
}, listCacheNamesInPage, [
  origin,
  NAVIGATED_ERROR,
]);

const listCachesInPage = async (origin: string, navigatedError: string): Promise<InjectionType<CollectionType[]>> => {
  try {
    if (location.origin !== origin) {
      return {
        error: navigatedError,
      };
    }

    // ! Absent on a page served over plain HTTP.
    if (!('caches' in window)) {
      return {
        result: [],
      };
    }

    const names = await caches.keys();

    return {
      result: await Promise.all(names.map(async (name) => {
        try {
          const cache = await caches.open(name);
          const requests = await cache.keys();

          return {
            count: requests.length,
            name,
          };
        } catch (e: unknown) {
          if (!(e instanceof Error || e instanceof DOMException)) {
            throw e;
          }

          return {
            count: 0,
            isUnreadable: true as const,
            name,
          };
        }
      })),
    };
  } catch (e: unknown) {
    return {
      error: e instanceof Error || e instanceof DOMException ? e.name : '',
    };
  }
};

export const listCaches = ({
  origin,
  tabId,
}: PageTargetType): Promise<CollectionType[]> => runInPage({
  tabId,
}, listCachesInPage, [
  origin,
  NAVIGATED_ERROR,
]);

// ! One address may have several answers, which `Vary` tells apart: their rank completes the id.
const readCacheInPage = async (
  origin: string,
  name: string,
  offset: number,
  limit: number,
  navigatedError: string,
): Promise<InjectionType<RecordPageType>> => {
  try {
    if (location.origin !== origin) {
      return {
        error: navigatedError,
      };
    }

    // ! Opening a cache deleted since it was listed would create it again.
    if (!await caches.has(name)) {
      return {
        result: {
          records: [],
          total: 0,
        },
      };
    }

    const cache = await caches.open(name);
    const requests = await cache.keys();
    const ranks = new Map<string, number>();
    const records = requests.map(({
      url,
    }) => {
      const rank = ranks.get(url) ?? 0;

      ranks.set(url, rank + 1);

      return {
        id: `${String(rank)} ${url}`,
        label: url,
        preview: null,
      };
    });

    return {
      result: {
        records: records.slice(offset, offset + limit),
        total: records.length,
      },
    };
  } catch (e: unknown) {
    return {
      error: e instanceof Error || e instanceof DOMException ? e.name : '',
    };
  }
};

export const readCacheRecords = (
  {
    origin,
    tabId,
  }: PageTargetType,
  name: string,
  offset: number,
  limit: number,
): Promise<RecordPageType> => runInPage({
  tabId,
}, readCacheInPage, [
  origin,
  name,
  offset,
  limit,
  NAVIGATED_ERROR,
]);

const deleteFromCacheInPage = async (
  origin: string,
  name: string,
  id: string | null,
  navigatedError: string,
): Promise<InjectionType<true>> => {
  try {
    if (location.origin !== origin) {
      return {
        error: navigatedError,
      };
    }

    if (id === null) {
      await caches.delete(name);
    } else if (await caches.has(name)) {
      const cache = await caches.open(name);
      const separator = id.indexOf(' ');
      const address = id.slice(separator + 1);
      const requests = await cache.keys();
      const request = requests.filter(({
        url,
      }) => url === address)[Number(id.slice(0, separator))];

      if (request) {
        await cache.delete(request);
      }
    }

    return {
      result: true,
    };
  } catch (e: unknown) {
    return {
      error: e instanceof Error || e instanceof DOMException ? e.name : '',
    };
  }
};

// ! `null` deletes the whole cache.
export const deleteFromCache = async (
  {
    origin,
    tabId,
  }: PageTargetType,
  name: string,
  id: string | null,
): Promise<void> => {
  await runInPage({
    tabId,
  }, deleteFromCacheInPage, [
    origin,
    name,
    id,
    NAVIGATED_ERROR,
  ]);
};
