export enum CollectionKind {
  CACHE = 'cache',
  INDEXED_DB = 'indexed-db',
}

export type CollectionType = {
  count: number;
  database?: string;
  // ! Held by the page, or refused by the browser: `count` says nothing.
  isUnreadable?: true;
  // ! Absent for a database without a store, or unreadable.
  name?: string;
};

export type CollectionIdType = Pick<CollectionType, 'database' | 'name'>;

export type RecordType = {
  // ! An encoded key, or the rank and address of a cached request.
  id: string;
  label: string;
  preview: string | null;
};

export type RecordPageType = {
  records: RecordType[];
  total: number;
};
