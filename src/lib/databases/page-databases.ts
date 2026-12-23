import type { PageTargetType } from '$lib/page/run-in-page';

import {
  deleteFromCache,
  listCaches,
  readCacheRecords,
} from './cache-storage';
import {
  type CollectionIdType,
  CollectionKind,
  type CollectionType,
  type RecordPageType,
} from './collection.types';
import {
  deleteDatabase,
  deleteFromStore,
  listStores,
  readStoreRecord,
  readStoreRecords,
} from './indexed-db';

export const RECORD_PAGE_SIZE = 100;

export const listCollections = (page: PageTargetType, kind: CollectionKind): Promise<CollectionType[]> =>
  kind === CollectionKind.CACHE ? listCaches(page) : listStores(page);

export const readRecords = async (
  page: PageTargetType,
  {
    database,
    name,
  }: CollectionIdType,
  offset: number,
): Promise<RecordPageType> => {
  if (name === undefined) {
    return {
      records: [],
      total: 0,
    };
  }

  return database === undefined
    ? readCacheRecords(page, name, offset, RECORD_PAGE_SIZE)
    : readStoreRecords(page, {
        database,
        name,
      }, offset, RECORD_PAGE_SIZE);
};

export const readRecord = async (
  page: PageTargetType,
  {
    database,
    name,
  }: CollectionIdType,
  id: string,
): Promise<string> => database === undefined || name === undefined
  ? ''
  : readStoreRecord(page, {
      database,
      name,
    }, id);

export type DeletionTargetType = PageTargetType & {
  collection: CollectionIdType;
  recordId?: string;
};

export const deleteRecords = async ({
  collection: {
    database,
    name,
  },
  recordId,
  ...page
}: DeletionTargetType): Promise<void> => {
  if (database !== undefined) {
    await (name === undefined
      ? deleteDatabase(page, database)
      : deleteFromStore(page, {
          database,
          name,
        }, recordId ?? null));
  } else if (name !== undefined) {
    await deleteFromCache(page, name, recordId ?? null);
  }
};
