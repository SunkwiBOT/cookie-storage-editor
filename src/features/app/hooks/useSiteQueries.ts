import {
  type InfiniteData,
  keepPreviousData,
  useInfiniteQuery,
  type UseInfiniteQueryResult,
  useQuery,
  type UseQueryResult,
} from '@tanstack/react-query';
import { useState } from 'react';

import { ALL_SITES_PATTERN } from '$lib/access/access';
import type { CookieType } from '$lib/cookies/cookie.types';
import type {
  CollectionIdType,
  CollectionKind,
  CollectionType,
  RecordPageType,
} from '$lib/databases/collection.types';
import { RECORD_PAGE_SIZE } from '$lib/databases/page-databases';
import { type SiteTargetType, toOriginPatterns } from '$lib/site/site.utils';
import type { StorageArea } from '$lib/storage/page-storage';
import type { TabTargetType } from '$lib/tab/tab';
import type { StorageItemType } from '$lib/transfer/transfer.types';

import { useApp } from '../app.context';
import { QueryKey } from '../query-keys.constants';

// ! No browser event tells that a page changed its storage, nor that a click on the icon gave access to it.
const PAGE_POLL_MS = 1000;
const LARGE_STORAGE_POLL_MS = 5000;
const LARGE_STORAGE_LENGTH = 500_000;

const sizeOf = (items: StorageItemType[]): number => items.reduce((sum, {
  value,
}) => sum + value.length, 0);

export type ReadType<Data> = Pick<UseQueryResult<Data>, 'data' | 'error'>;

// ! A query without data forgets its error at each new try: the message would blink.
const useSteadyError = <Data>({
  data,
  error,
  isPending,
}: Pick<UseQueryResult<Data>, 'data' | 'error' | 'isPending'>): ReadType<Data> => {
  const [
    lastError,
    setLastError,
  ] = useState(error);

  if (!isPending && error !== lastError) {
    setLastError(error);
  }

  return {
    data,
    error: isPending ? lastError : error,
  };
};

export const useTab = (tabId: number | null): UseQueryResult<TabTargetType | null> => {
  const {
    engine,
  } = useApp();

  return useQuery({
    queryFn: () => engine.readTab(tabId),
    queryKey: [
      QueryKey.TAB,
      tabId,
    ],
    refetchInterval: ({
      state,
    }) => state.data?.isAddressHidden ? PAGE_POLL_MS : false,
  });
};

export const useAccess = (origins: string[]): UseQueryResult<boolean> => {
  const {
    engine,
  } = useApp();

  return useQuery({
    enabled: origins.length > 0,
    queryFn: () => engine.hasAccess(origins),
    queryKey: [
      QueryKey.ACCESS,
      origins,
    ],
  });
};

const ALL_SITES = [
  ALL_SITES_PATTERN,
];

export const useAllSitesAccess = (): UseQueryResult<boolean> => useAccess(ALL_SITES);

export const useCookieAccess = ({
  site,
}: SiteTargetType): UseQueryResult<boolean> => useAccess(toOriginPatterns(site));

export const useSiteCookies = (target: SiteTargetType, isAllowed: boolean): ReadType<CookieType[]> => {
  const {
    engine,
  } = useApp();
  const {
    site,
    storeId,
  } = target;

  return useSteadyError(useQuery({
    enabled: isAllowed,
    queryFn: () => engine.listSiteCookies({
      site,
      storeId,
    }),
    queryKey: [
      QueryKey.COOKIES,
      site,
      storeId,
    ],
  }));
};

export const useStoreCookies = (storeId: string, isAllowed: boolean): ReadType<CookieType[]> => {
  const {
    engine,
  } = useApp();

  return useSteadyError(useQuery({
    enabled: isAllowed,
    queryFn: () => engine.listStoreCookies(storeId),
    queryKey: [
      QueryKey.STORE_COOKIES,
      storeId,
    ],
  }));
};

export const useStorageItems = ({
  site,
  tabId,
}: SiteTargetType, area: StorageArea): ReadType<StorageItemType[]> => {
  const {
    engine,
  } = useApp();

  return useSteadyError(useQuery({
    queryFn: () => engine.readItems({
      area,
      origin: site.origin,
      tabId,
    }),
    queryKey: [
      QueryKey.ITEMS,
      tabId,
      site.origin,
      area,
    ],
    refetchInterval: ({
      state,
    }) => state.data && sizeOf(state.data) > LARGE_STORAGE_LENGTH ? LARGE_STORAGE_POLL_MS : PAGE_POLL_MS,
  }));
};

export const useCollections = ({
  site,
  tabId,
}: SiteTargetType, kind: CollectionKind): ReadType<CollectionType[]> => {
  const {
    engine,
  } = useApp();

  return useSteadyError(useQuery({
    queryFn: () => engine.listCollections({
      origin: site.origin,
      tabId,
    }, kind),
    queryKey: [
      QueryKey.COLLECTIONS,
      tabId,
      site.origin,
      kind,
    ],
    refetchInterval: ({
      state,
    }) => state.error ? PAGE_POLL_MS : false,
  }));
};

export const useRecords = ({
  site: {
    origin,
  },
  tabId,
}: SiteTargetType, collection: CollectionIdType): UseInfiniteQueryResult<InfiniteData<RecordPageType>> => {
  const {
    engine,
  } = useApp();

  return useInfiniteQuery({
    queryKey: [
      QueryKey.RECORDS,
      tabId,
      origin,
      collection,
    ],
    queryFn: ({
      pageParam,
    }) => engine.readRecords({
      origin,
      tabId,
    }, collection, pageParam),
    initialPageParam: 0,
    placeholderData: keepPreviousData,
    getNextPageParam: ({
      total,
    }, pages) => {
      const read = pages.length * RECORD_PAGE_SIZE;

      return read < total ? read : null;
    },
  });
};

export const useRecord = ({
  site: {
    origin,
  },
  tabId,
}: SiteTargetType, collection: CollectionIdType, id: string | null): UseQueryResult<string> => {
  const {
    engine,
  } = useApp();

  return useQuery({
    enabled: id !== null,
    queryFn: () => engine.readRecord({
      origin,
      tabId,
    }, collection, id ?? ''),
    queryKey: [
      QueryKey.RECORDS,
      tabId,
      origin,
      collection,
      id,
    ],
  });
};
