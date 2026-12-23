import {
  IN_USE_ERROR,
  type InjectionType,
  NAVIGATED_ERROR,
  type PageTargetType,
  runInPage,
  UNREADABLE_ERROR,
} from '$lib/page/run-in-page';
import { answerWithin } from '$lib/promise.utils';

import type {
  CollectionType,
  RecordPageType,
  RecordType,
} from './collection.types';

const WAITING_TIMEOUT_MS = 1000;

const listDatabaseNamesInPage = async (origin: string, navigatedError: string): Promise<InjectionType<string[]>> => {
  try {
    if (location.origin !== origin) {
      return {
        error: navigatedError,
      };
    }

    return {
      result: (await indexedDB.databases()).map(({
        name,
      }) => name).filter((name) => name !== undefined),
    };
  } catch (e: unknown) {
    return {
      error: e instanceof Error || e instanceof DOMException ? e.name : '',
    };
  }
};

// ! `null` when they cannot be listed: Firefox 140 waits as long as a deletion waits for the page.
export const listDatabaseNames = ({
  origin,
  tabId,
}: PageTargetType): Promise<string[] | null> =>
  answerWithin(WAITING_TIMEOUT_MS, runInPage({
    tabId,
  }, listDatabaseNamesInPage, [
    origin,
    NAVIGATED_ERROR,
  ]));

const listStoresInPage = async (
  origin: string,
  names: string[],
  timeout: number,
  navigatedError: string,
): Promise<InjectionType<CollectionType[]>> => {
  type StoreType = {
    count: number;
    database: string;
    isUnreadable?: true;
    name?: string;
  };

  const listStores = async (name: string): Promise<StoreType[]> => {
    const database = await new Promise<IDBDatabase | null>((resolve, reject) => {
      const request = indexedDB.open(name);
      // ! A deletion or an upgrade waiting for the page to close the database holds every later opening.
      const timer = setTimeout(() => {
        request.onsuccess = () => {
          request.result.close();
        };
        reject(new Error(name));
      }, timeout);

      request.onsuccess = () => {
        clearTimeout(timer);
        resolve(request.result);
      };
      request.onerror = () => {
        clearTimeout(timer);
        reject(request.error ?? new Error(name));
      };
      // ! Deleted since it was listed: opening it would create it again.
      request.onupgradeneeded = () => {
        clearTimeout(timer);
        request.transaction?.abort();
        resolve(null);
      };
    });

    if (!database) {
      return [];
    }

    const stores = [
      ...database.objectStoreNames,
    ];

    try {
      if (stores.length === 0) {
        return [
          {
            count: 0,
            database: name,
          },
        ];
      }

      const transaction = database.transaction(stores, 'readonly');

      return await Promise.all(stores.map((store) => new Promise<StoreType>((resolve, reject) => {
        const request = transaction.objectStore(store).count();

        request.onsuccess = () => {
          resolve({
            count: request.result,
            database: name,
            name: store,
          });
        };
        request.onerror = () => {
          reject(request.error ?? new Error(store));
        };
      })));
    } finally {
      database.close();
    }
  };

  const listReadable = async (name: string): Promise<StoreType[]> => {
    try {
      return await listStores(name);
    } catch (e: unknown) {
      if (!(e instanceof Error || e instanceof DOMException)) {
        throw e;
      }

      return [
        {
          count: 0,
          database: name,
          isUnreadable: true,
        },
      ];
    }
  };

  try {
    if (location.origin !== origin) {
      return {
        error: navigatedError,
      };
    }

    return {
      result: (await Promise.all(names.map((name) => listReadable(name)))).flat(),
    };
  } catch (e: unknown) {
    return {
      error: e instanceof Error || e instanceof DOMException ? e.name : '',
    };
  }
};

export const listStores = async ({
  origin,
  tabId,
}: PageTargetType): Promise<CollectionType[]> => {
  const names = await listDatabaseNames({
    origin,
    tabId,
  });

  return names
    ? runInPage({
        tabId,
      }, listStoresInPage, [
        origin,
        names,
        WAITING_TIMEOUT_MS,
        NAVIGATED_ERROR,
      ])
    : [
        {
          count: 0,
          isUnreadable: true,
        },
      ];
};

enum StoreAction {
  DELETE = 'delete',
  EMPTY = 'empty',
  PAGE = 'page',
  RECORD = 'record',
}

type StoreOperationType = {
  action: `${StoreAction.DELETE}`;
  id: string;
} | {
  // ! Not a `null` id: Chrome drops the `null` properties of an argument.
  action: `${StoreAction.EMPTY}`;
} | {
  action: `${StoreAction.PAGE}`;
  limit: number;
  offset: number;
} | {
  action: `${StoreAction.RECORD}`;
  id: string;
};

const runStoreInPage = async (
  origin: string,
  databaseName: string,
  storeName: string,
  operation: StoreOperationType,
  limits: {
    length: number;
    parts: number;
  },
  timeout: number,
  errors: {
    navigated: string;
    unreadable: string;
  },
): Promise<InjectionType<RecordPageType>> => {
  type EncodedKeyType = [
    'array',
    EncodedKeyType[],
  ] | [
    'binary',
    number[],
  ] | [
    'date',
    number,
  ] | [
    'number' | 'string',
    string,
  ];

  const encodeKey = (key: IDBValidKey): EncodedKeyType => {
    if (typeof key === 'number') {
      return [
        'number',
        String(key),
      ];
    }

    if (typeof key === 'string') {
      return [
        'string',
        key,
      ];
    }

    if (key instanceof Date) {
      return [
        'date',
        key.getTime(),
      ];
    }

    if (Array.isArray(key)) {
      return [
        'array',
        key.map((part: IDBValidKey) => encodeKey(part)),
      ];
    }

    const bytes = key instanceof ArrayBuffer
      ? new Uint8Array(key)
      : new Uint8Array(key.buffer, key.byteOffset, key.byteLength);

    return [
      'binary',
      [
        ...bytes,
      ],
    ];
  };

  const decodeKey = ([
    type,
    content,
  ]:
  EncodedKeyType): IDBValidKey => {
    switch (type) {
      case 'array': {
        return content.map((part) => decodeKey(part));
      }

      case 'binary': {
        return new Uint8Array(content);
      }

      case 'date': {
        return new Date(content);
      }

      case 'number': {
        return Number(content);
      }

      case 'string': {
        return content;
      }
    }
  };

  const describe = (value: unknown): string => {
    const ancestors: unknown[] = [];
    let parts = 0;

    const toJson = function (this: unknown, _: string, part: unknown): unknown {
      if (typeof part === 'bigint') {
        return `${String(part)}n`;
      }

      if (typeof part !== 'object' || part === null) {
        return part;
      }

      while (ancestors.length > 0 && ancestors.at(-1) !== this) {
        ancestors.pop();
      }

      if (ancestors.includes(part)) {
        return '[Circular]';
      }

      parts += 1;

      // ! A few objects that refer to each other many times over can stand for billions of parts.
      if (parts > limits.parts) {
        return '[…]';
      }

      if (part instanceof Blob) {
        return `[Blob ${part.type} ${String(part.size)}]`;
      }

      if (part instanceof ArrayBuffer || ArrayBuffer.isView(part)) {
        return `[${part.constructor.name} ${String(part.byteLength)}]`;
      }

      ancestors.push(part);

      if (part instanceof Map || part instanceof Set) {
        const shown = {
          [part instanceof Map ? 'Map' : 'Set']: [
            ...part,
          ] as unknown[],
        };

        ancestors.push(shown);

        return shown;
      }

      return part;
    };

    try {
      return ((JSON.stringify(value, toJson) as string | undefined) ?? String(value)).slice(0, limits.length);
    } catch (e: unknown) {
      if (e instanceof RangeError) {
        return '[…]';
      }

      throw e;
    }
  };

  const toRecord = (key: IDBValidKey, value: unknown): RecordType => {
    let label: string;

    if (typeof key === 'string') {
      label = key;
    } else {
      label = key instanceof Date ? key.toISOString() : describe(key);
    }

    return {
      id: JSON.stringify(encodeKey(key)),
      label,
      preview: describe(value),
    };
  };

  try {
    if (location.origin !== origin) {
      return {
        error: errors.navigated,
      };
    }

    const database = await new Promise<IDBDatabase>((resolve, reject) => {
      const request = indexedDB.open(databaseName);
      // ! A deletion or an upgrade waiting for the page to close the database holds every later opening.
      const timer = setTimeout(() => {
        request.onsuccess = () => {
          request.result.close();
        };
        reject(new DOMException(databaseName, errors.unreadable));
      }, timeout);

      request.onsuccess = () => {
        clearTimeout(timer);
        resolve(request.result);
      };
      request.onerror = () => {
        clearTimeout(timer);
        reject(request.error ?? new Error(databaseName));
      };
      // ! Deleted since it was listed: opening it would create it again.
      request.onupgradeneeded = () => {
        clearTimeout(timer);
        request.transaction?.abort();
        reject(new DOMException(databaseName, 'NotFoundError'));
      };
    });

    try {
      const isReading = operation.action === 'page' || operation.action === 'record';
      const transaction = database.transaction(storeName, isReading ? 'readonly' : 'readwrite');
      const store = transaction.objectStore(storeName);
      const records: RecordType[] = [];
      const finished = new Promise<void>((resolve, reject) => {
        transaction.oncomplete = () => {
          resolve();
        };
        transaction.onabort = () => {
          reject(transaction.error ?? new Error(storeName));
        };
      });
      const count = store.count();

      switch (operation.action) {
        case 'delete': {
          store.delete(decodeKey(JSON.parse(operation.id) as EncodedKeyType));

          break;
        }

        case 'empty': {
          store.clear();

          break;
        }

        case 'page': {
          const {
            limit,
            offset,
          } = operation;
          const request = store.openCursor();
          let isPlaced = offset === 0;

          request.onsuccess = () => {
            const cursor = request.result;

            if (!cursor || records.length === limit) {
              return;
            }

            if (isPlaced) {
              records.push(toRecord(cursor.primaryKey, cursor.value));
              cursor.continue();
            } else {
              isPlaced = true;
              cursor.advance(offset);
            }
          };

          break;
        }

        case 'record': {
          const key = decodeKey(JSON.parse(operation.id) as EncodedKeyType);
          const request = store.get(key);

          request.onsuccess = () => {
            records.push(toRecord(key, request.result));
          };

          break;
        }
      }

      await finished;

      return {
        result: {
          records,
          total: count.result,
        },
      };
    } finally {
      database.close();
    }
  } catch (e: unknown) {
    return {
      error: e instanceof Error || e instanceof DOMException ? e.name : '',
    };
  }
};

const PREVIEW_LENGTH = 200;
const MAX_VALUE_LENGTH = 200_000;
const MAX_VALUE_PARTS = 100_000;
type StoreIdType = {
  database: string;
  name: string;
};

const runStore = (
  {
    origin,
    tabId,
  }: PageTargetType,
  {
    database,
    name,
  }: StoreIdType,
  operation: StoreOperationType,
  maxLength: number,
): Promise<RecordPageType> => runInPage({
  tabId,
}, runStoreInPage, [
  origin,
  database,
  name,
  operation,
  {
    length: maxLength,
    parts: MAX_VALUE_PARTS,
  },
  WAITING_TIMEOUT_MS,
  {
    navigated: NAVIGATED_ERROR,
    unreadable: UNREADABLE_ERROR,
  },
]);

export const readStoreRecords = (
  page: PageTargetType,
  store: StoreIdType,
  offset: number,
  limit: number,
): Promise<RecordPageType> => runStore(page, store, {
  action: StoreAction.PAGE,
  limit,
  offset,
}, PREVIEW_LENGTH);

export const readStoreRecord = async (page: PageTargetType, store: StoreIdType, id: string): Promise<string> => {
  const {
    records: [
      record,
    ],
  } = await runStore(page, store, {
    action: StoreAction.RECORD,
    id,
  }, MAX_VALUE_LENGTH);

  return record?.preview ?? '';
};

export const deleteFromStore = async (page: PageTargetType, store: StoreIdType, id: string | null): Promise<void> => {
  await runStore(page, store, id === null
    ? {
        action: StoreAction.EMPTY,
      }
    : {
        action: StoreAction.DELETE,
        id,
      }, 0);
};

const deleteDatabaseInPage = async (
  origin: string,
  name: string,
  timeout: number,
  errors: {
    inUse: string;
    navigated: string;
  },
): Promise<InjectionType<true>> => {
  try {
    if (location.origin !== origin) {
      return {
        error: errors.navigated,
      };
    }

    return await new Promise((resolve) => {
      const request = indexedDB.deleteDatabase(name);

      // ! Behind a deletion that already waits for the page, this one waits without firing `blocked`.
      setTimeout(() => {
        resolve({
          error: errors.inUse,
        });
      }, timeout);
      request.onsuccess = () => {
        resolve({
          result: true,
        });
      };
      request.onerror = () => {
        resolve({
          error: request.error?.name ?? '',
        });
      };
      // ! The browser cannot take the request back: it deletes the database once the page closes it.
      request.onblocked = () => {
        resolve({
          error: errors.inUse,
        });
      };
    });
  } catch (e: unknown) {
    return {
      error: e instanceof Error || e instanceof DOMException ? e.name : '',
    };
  }
};

export const deleteDatabase = async ({
  origin,
  tabId,
}: PageTargetType, name: string): Promise<void> => {
  await runInPage({
    tabId,
  }, deleteDatabaseInPage, [
    origin,
    name,
    WAITING_TIMEOUT_MS,
    {
      inUse: IN_USE_ERROR,
      navigated: NAVIGATED_ERROR,
    },
  ]);
};

const isHeldInPage = async (
  origin: string,
  name: string,
  timeout: number,
  navigatedError: string,
): Promise<InjectionType<boolean>> => {
  if (location.origin !== origin) {
    return {
      error: navigatedError,
    };
  }

  return new Promise((resolve) => {
    const request = indexedDB.open(name);
    const answer = (result: boolean): void => {
      resolve({
        result,
      });
    };

    setTimeout(() => {
      answer(true);
    }, timeout);
    request.onsuccess = () => {
      request.result.close();
      answer(false);
    };
    request.onerror = () => {
      answer(false);
    };
    // ! Already deleted: opening it would create it again.
    request.onupgradeneeded = () => {
      request.transaction?.abort();
    };
  });
};

export const isDatabaseHeld = ({
  origin,
  tabId,
}: PageTargetType, name: string): Promise<boolean> => runInPage({
  tabId,
}, isHeldInPage, [
  origin,
  name,
  WAITING_TIMEOUT_MS,
  NAVIGATED_ERROR,
]);
