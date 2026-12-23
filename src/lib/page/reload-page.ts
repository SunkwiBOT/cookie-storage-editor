import { answerWithin } from '$lib/promise.utils';
import { StorageArea, type StoragesType } from '$lib/storage/page-storage';
import { isTabLoading, reloadTab } from '$lib/tab/tab';
import type { SiteDataType } from '$lib/transfer/transfer.types';

import {
  findDocument,
  type InjectionType,
  NAVIGATED_ERROR,
  type PageDocumentType,
  PageError,
  PageFailure,
  type PageTargetType,
  PRIVILEGED_WORLD,
  readDocument,
  runInPage,
} from './run-in-page';

// ! Opened again, a document loses all its listeners: no later one could stop those a page has on its own window.
const silenceInPage = (origin: string, navigatedError: string): InjectionType<boolean> => {
  if (location.origin !== origin) {
    return {
      error: navigatedError,
    };
  }

  try {
    const leaving = document.createEvent('BeforeUnloadEvent');

    leaving.initEvent('beforeunload', false, true);
    dispatchEvent(leaving);

    const isUnsaved = leaving.defaultPrevented || leaving.returnValue !== '';

    // ! The browser must still ask before it drops what the user typed.
    if (isUnsaved && navigator.userActivation.hasBeenActive) {
      return {
        result: false,
      };
    }

    const probe = new Event(String(Math.random()));
    const heard: Event[] = [];

    addEventListener(probe.type, (event) => {
      heard.push(event);
    });

    // ! Before `stop()`: a document whose parser was stopped at work can never be opened again.
    document.open();
    document.close();

    // ! Its requests and timers outlive its listeners, and would renew its session as well.
    stop();

    for (let timer = window.setTimeout(() => undefined); timer > 0; timer -= 1) {
      clearTimeout(timer);
    }

    // ! The browser ignores some calls to `open()` without a word: the listeners are then all still there.
    dispatchEvent(probe);

    return {
      result: heard.length === 0,
    };
  } catch (e: unknown) {
    return {
      error: e instanceof Error || e instanceof DOMException ? e.name : '',
    };
  }
};

// ! A worker, a socket or a request tried again outlives all that. Unless the page locked them, its cookies are closed.
const isolateInPage = (origin: string, navigatedError: string): InjectionType<true> => {
  if (location.origin !== origin) {
    return {
      error: navigatedError,
    };
  }

  // ! Refused, a request could be tried again without a pause, and the page would never leave.
  const waitForever = () => new Promise(() => undefined);

  Reflect.defineProperty(document, 'cookie', {
    value: '',
  });
  Reflect.defineProperty(window, 'fetch', {
    value: waitForever,
  });
  Reflect.defineProperty(XMLHttpRequest.prototype, 'send', {
    value: () => undefined,
  });

  if ('cookieStore' in window) {
    Reflect.defineProperty(CookieStore.prototype, 'set', {
      value: waitForever,
    });
  }

  // ! What was tried again in between.
  stop();

  return {
    result: true,
  };
};

type StorageReturnsType = {
  areas: `${StorageArea}`[];
  isBeforeScripts: boolean;
};

const undoReturnsInPage = (
  origin: string,
  formerJson: string,
  wantedJson: string,
  {
    isSilent,
    leavingEvents,
    lifetime,
  }: {
    isSilent: boolean;
    leavingEvents: string[];
    lifetime: number;
  },
  navigatedError: string,
): InjectionType<StorageReturnsType> => {
  try {
    if (location.origin !== origin) {
      return {
        error: navigatedError,
      };
    }

    const former = JSON.parse(formerJson) as StoragesType;
    const wanted = JSON.parse(wantedJson) as StoragesType;

    const undo = (): StorageReturnsType => {
      const isBeforeScripts = document.scripts.length === 0;
      const isAllUndone = isBeforeScripts || !isSilent;

      const areas = ([
        'localStorage',
        'sessionStorage',
      ] as const).filter((area) => {
        const storage = window[area];

        const toValues = (items: StoragesType[typeof area]): Map<string, string> => new Map(items.map(({
          key,
          value,
        }) => [
          key,
          value,
        ]));

        const formerValues = toValues(former[area]);
        const wantedValues = toValues(wanted[area]);
        const changed = [
          ...new Set([
            ...formerValues.keys(),
            ...wantedValues.keys(),
            ...isAllUndone
              ? Array.from({
                  length: storage.length,
                }, (_, index) => storage.key(index) ?? '')
              : [],
          ]),
        ].filter((key) => storage.getItem(key) !== (wantedValues.get(key) ?? null));
        // ! After a silent page, any other value is most likely a new one of the site.
        const returned = changed.filter((key) => !isSilent || storage.getItem(key) === formerValues.get(key));
        const undone = isAllUndone ? changed : returned;

        // ! All removed first: a full storage would refuse the values written back.
        for (const key of undone) {
          storage.removeItem(key);
        }

        for (const key of undone) {
          const value = wantedValues.get(key);

          if (value !== undefined) {
            storage.setItem(key, value);
          }
        }

        return returned.length > 0;
      });

      return {
        areas,
        isBeforeScripts,
      };
    };

    const end = Date.now() + lifetime;

    for (const name of leavingEvents) {
      // ! A page that stays after all gets its storage back.
      addEventListener(name, () => {
        if (Date.now() < end) {
          undo();
        }
      });
    }

    return {
      result: undo(),
    };
  } catch (e: unknown) {
    return {
      error: e instanceof Error || e instanceof DOMException ? e.name : '',
    };
  }
};

const RELOAD_TIMEOUT_MS = 20_000;
const ANSWER_TIMEOUT_MS = 5000;
const CHECK_INTERVAL_MS = 5;
const LEAVING_EVENTS = [
  'pagehide',
  'visibilitychange',
  'unload',
];

const sleep = (delay: number): Promise<void> => new Promise((resolve) => {
  setTimeout(resolve, delay);
});

type AwaitedDocumentType = {
  document: PageDocumentType | null;
  // ! The tab is closed, or shows a page where no script can run.
  isOutOfReach: boolean;
};

const waitForDocument = async (
  tabId: number,
  timeout: number,
  isAwaited: (document: PageDocumentType) => boolean,
): Promise<AwaitedDocumentType> => {
  const end = Date.now() + timeout;
  let isSettled = false;

  while (Date.now() < end) {
    try {
      const document = await answerWithin(end - Date.now(), readDocument(tabId));

      if (document && isAwaited(document)) {
        return {
          document,
          isOutOfReach: false,
        };
      }

      isSettled = false;
    } catch (e: unknown) {
      if (!(e instanceof PageError)) {
        throw e;
      }

      if (isSettled) {
        return {
          document: null,
          isOutOfReach: true,
        };
      }

      // ! Between two documents, the tab has none to run in: only a refusal once nothing loads any more counts.
      isSettled = !await isTabLoading(tabId);
    }

    await sleep(CHECK_INTERVAL_MS);
  }

  return {
    document: null,
    isOutOfReach: false,
  };
};

type ReloadedDocumentType = {
  arrived: PageDocumentType | null;
  // ! Closed, or on another site. Without a new document otherwise, the former one is still there.
  hasLeft: boolean;
};

const reloadDocument = async (leaving: PageDocumentType): Promise<ReloadedDocumentType> => {
  const {
    origin,
    tabId,
  } = leaving;

  await reloadTab(tabId);

  const {
    document,
    isOutOfReach,
  } = await waitForDocument(tabId, RELOAD_TIMEOUT_MS, ({
    documentId,
    id,
  }) => id !== leaving.id &&
    // ! For a moment, Chrome gives the new document the id of the former one, which then leads nowhere.
    (documentId === undefined || documentId !== leaving.documentId));
  const hasLeft = isOutOfReach || (document !== null && document.origin !== origin);

  return {
    arrived: hasLeft ? null : document,
    hasLeft,
  };
};

const silenceDocument = async (document: PageDocumentType): Promise<boolean> => {
  const args: [
    string,
    string,
  ] = [
    document.origin,
    NAVIGATED_ERROR,
  ];

  try {
    const isSilent = await answerWithin(ANSWER_TIMEOUT_MS, runInPage({
      ...document,
      world: PRIVILEGED_WORLD,
    }, silenceInPage, args));

    if (!isSilent) {
      return false;
    }

    await answerWithin(ANSWER_TIMEOUT_MS, runInPage({
      ...document,
      world: 'MAIN',
    }, isolateInPage, args));

    return true;
  } catch (e: unknown) {
    // ! An XML document cannot be opened again, nor one whose scripts broke it.
    if (e instanceof PageError && e.failure !== PageFailure.NAVIGATED) {
      return false;
    }

    throw e;
  }
};

// ! Before anything changes: a page that would ask before leaving is reloaded, then silenced before the user types.
export const silencePage = async (page: PageTargetType): Promise<boolean> => {
  const leaving = await findDocument(page);

  if (await silenceDocument(leaving)) {
    return true;
  }

  const {
    arrived,
    hasLeft,
  } = await reloadDocument(leaving);

  if (!arrived) {
    throw new PageError(hasLeft ? PageFailure.NAVIGATED : PageFailure.NOT_RELOADED);
  }

  return silenceDocument(arrived);
};

export const EVERY_AREA: (keyof SiteDataType)[] = [
  'cookies',
  'localStorage',
  'sessionStorage',
];

type ChangedPageType = {
  hasOtherTabs: boolean;
  isSilent: boolean;
};

// ! What a page writes as it leaves is undone there, then in the new page. Answers where it may be back all the same.
export const reloadChangedPage = async (
  page: PageTargetType,
  former: StoragesType,
  wanted: StoragesType,
  {
    hasOtherTabs,
    isSilent,
  }: ChangedPageType,
): Promise<(keyof SiteDataType)[]> => {
  const formerJson = JSON.stringify(former);
  const wantedJson = JSON.stringify(wanted);
  // ! Not seen as it leaves, a silent page writes nothing more. Another one may.
  const unseen = isSilent ? [] : EVERY_AREA;

  const undoReturns = (document: PageDocumentType, leavingEvents: string[]): Promise<StorageReturnsType | null> =>
    answerWithin(ANSWER_TIMEOUT_MS, runInPage(document, undoReturnsInPage, [
      page.origin,
      formerJson,
      wantedJson,
      {
        isSilent,
        leavingEvents,
        lifetime: RELOAD_TIMEOUT_MS,
      },
      NAVIGATED_ERROR,
    ]));

  const leaving = await answerWithin(ANSWER_TIMEOUT_MS, findDocument(page));

  if (!leaving || !await undoReturns(leaving, LEAVING_EVENTS)) {
    return EVERY_AREA;
  }

  const {
    arrived,
    hasLeft,
  } = await reloadDocument(leaving);

  if (hasLeft) {
    return [];
  }

  if (!arrived) {
    return unseen;
  }

  if (!isSilent) {
    // ! It may have read its former session as it started, and write it again while it loads.
    await waitForDocument(page.tabId, ANSWER_TIMEOUT_MS, ({
      isLoaded,
    }) => isLoaded);
  }

  const shown = isSilent ? arrived : await answerWithin(ANSWER_TIMEOUT_MS, findDocument(page));
  const returns = shown && await undoReturns(shown, []);

  if (!returns) {
    return unseen;
  }

  // ! Once its scripts run, a page restored may write a former value itself: only another tab makes that doubtful.
  return returns.areas.filter((area) => returns.isBeforeScripts || !isSilent ||
    (hasOtherTabs && area === StorageArea.LOCAL));
};
