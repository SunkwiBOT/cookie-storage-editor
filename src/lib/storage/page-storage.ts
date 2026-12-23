import {
  findDocument,
  type InjectionType,
  KEY_CONFLICT_ERROR,
  NAVIGATED_ERROR,
  type PageTargetType,
  runInPage,
} from '$lib/page/run-in-page';
import type { SiteDataType, StorageItemType } from '$lib/transfer/transfer.types';

export enum StorageArea {
  LOCAL = 'localStorage',
  SESSION = 'sessionStorage',
}

// ! Read and written as JSON: Chrome replaces text that is not valid Unicode.
const readInPage = (area: `${StorageArea}`, origin: string, navigatedError: string): InjectionType<string> => {
  try {
    if (location.origin !== origin) {
      return {
        error: navigatedError,
      };
    }

    const storage = window[area];

    return {
      result: JSON.stringify(Array.from({
        length: storage.length,
      }, (_, index) => storage.key(index))
        .filter((key) => key !== null)
        .map((key) => ({
          key,
          value: storage.getItem(key) ?? '',
        }))),
    };
  } catch (e: unknown) {
    return {
      error: e instanceof Error || e instanceof DOMException ? e.name : '',
    };
  }
};

export type StorageChangeType = {
  // ! The change is refused when the area already holds this key.
  created?: string;
  removed?: string[];
  replace?: boolean;
  set?: StorageItemType[];
};

type AreaChangesType = Partial<Record<`${StorageArea}`, StorageChangeType>>;

const writeInPage = (
  origin: string,
  changes: string,
  errors: {
    conflict: string;
    navigated: string;
  },
): InjectionType<true> => {
  try {
    if (location.origin !== origin) {
      return {
        error: errors.navigated,
      };
    }

    const written = (Object.entries(JSON.parse(changes) as AreaChangesType) as [
      `${StorageArea}`,
      StorageChangeType,
    ][]).map(([
      area,
      change,
    ]) => {
      const storage = window[area];

      return {
        before: Array.from({
          length: storage.length,
        }, (_, index) => storage.key(index))
          .filter((key) => key !== null)
          .map((key) => [
            key,
            storage.getItem(key) ?? '',
          ] as const),
        change,
        storage,
      };
    });

    if (written.some(({
      change,
      storage,
    }) => change.created !== undefined && storage.getItem(change.created) !== null)) {
      return {
        error: errors.conflict,
      };
    }

    try {
      for (const {
        change,
        storage,
      } of written) {
        if (change.replace) {
          storage.clear();
        }

        for (const key of change.removed ?? []) {
          storage.removeItem(key);
        }

        for (const {
          key,
          value,
        } of change.set ?? []) {
          storage.setItem(key, value);
        }
      }
    } catch (e: unknown) {
      for (const {
        before,
        storage,
      } of written) {
        storage.clear();

        for (const [
          key,
          value,
        ] of before) {
          storage.setItem(key, value);
        }
      }

      throw e;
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

type PageStorageType = PageTargetType & {
  area: StorageArea;
};

export const readItems = async ({
  area,
  origin,
  tabId,
}: PageStorageType): Promise<StorageItemType[]> => JSON.parse(await runInPage({
  tabId,
}, readInPage, [
  area,
  origin,
  NAVIGATED_ERROR,
])) as StorageItemType[];

export type StoragesType = Omit<SiteDataType, 'cookies'>;

export const readStorages = async (page: PageTargetType): Promise<StoragesType> => {
  const [
    localStorage,
    sessionStorage,
  ] = await Promise.all([
    readItems({
      ...page,
      area: StorageArea.LOCAL,
    }),
    readItems({
      ...page,
      area: StorageArea.SESSION,
    }),
  ]);

  return {
    localStorage,
    sessionStorage,
  };
};

// ! All or nothing: every area goes back to what it held if one change is refused.
export const changeAreas = async (page: PageTargetType, changes: AreaChangesType): Promise<void> => {
  await runInPage(await findDocument(page), writeInPage, [
    page.origin,
    JSON.stringify(changes),
    {
      conflict: KEY_CONFLICT_ERROR,
      navigated: NAVIGATED_ERROR,
    },
  ]);
};

export const changeItems = ({
  area,
  ...target
}: PageStorageType, change: StorageChangeType): Promise<void> => changeAreas(target, {
  [area]: change,
});

export const saveItem = (target: PageStorageType, item: StorageItemType, previousKey?: string): Promise<void> =>
  changeItems(target, {
    set: [
      item,
    ],
    ...previousKey !== item.key && {
      created: item.key,
      ...previousKey !== undefined && {
        removed: [
          previousKey,
        ],
      },
    },
  });
