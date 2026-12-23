import { browser } from 'wxt/browser';

export type PageTargetType = {
  // ! Checked in the page itself: the tab may have moved to another site since.
  origin: string;
  tabId: number;
};

export enum PageFailure {
  BLOCKED = 'blocked',
  GONE = 'gone',
  IN_USE = 'in-use',
  KEY_CONFLICT = 'key-conflict',
  NAVIGATED = 'navigated',
  NOT_RELOADED = 'not-reloaded',
  QUOTA = 'quota',
  // ! The browser's own pages, its store, or a site not allowed yet.
  RESTRICTED = 'restricted',
  // ! What the extension kept itself: its key is lost, or its content damaged.
  UNDECRYPTABLE = 'undecryptable',
  UNKNOWN = 'unknown',
  UNREADABLE = 'unreadable',
}

export class PageError extends Error {
  readonly failure: PageFailure;

  constructor(failure: PageFailure, options?: ErrorOptions) {
    super(`Page ${failure}`, options);
    this.name = 'PageError';
    this.failure = failure;
  }
}

// ! The site was readable before: refused now, its tab was closed or shows a site without access.
export const toKeptError = (e: unknown): unknown =>
  e instanceof PageError && e.failure === PageFailure.RESTRICTED
    ? new PageError(PageFailure.NAVIGATED, {
        cause: e,
      })
    : e;

export type InjectionType<Result> = {
  error: string;
} | {
  result: Result;
};

export const NAVIGATED_ERROR = 'NavigatedError';
export const IN_USE_ERROR = 'InUseError';
export const UNREADABLE_ERROR = 'UnreadableError';
export const KEY_CONFLICT_ERROR = 'KeyConflictError';

const FAILURES: ReadonlyMap<string, PageFailure> = new Map([
  [
    IN_USE_ERROR,
    PageFailure.IN_USE,
  ],
  [
    KEY_CONFLICT_ERROR,
    PageFailure.KEY_CONFLICT,
  ],
  [
    NAVIGATED_ERROR,
    PageFailure.NAVIGATED,
  ],
  [
    'NotFoundError',
    PageFailure.GONE,
  ],
  [
    'QuotaExceededError',
    PageFailure.QUOTA,
  ],
  [
    'SecurityError',
    PageFailure.BLOCKED,
  ],
  [
    UNREADABLE_ERROR,
    PageFailure.UNREADABLE,
  ],
]);

type InjectionTargetType = {
  documentId?: string;
  tabId: number;
  // ! `MAIN` shares its objects with the page's scripts, which can read the arguments and change the answer.
  world?: 'ISOLATED' | 'MAIN';
};

// ! Firefox lets only the page itself open its document again and, in its older versions, see its service workers.
export const PRIVILEGED_WORLD = import.meta.env.FIREFOX ? 'MAIN' : 'ISOLATED';

// ! The browser serializes `func`: it reaches only its arguments, and returns its errors, which Chrome would drop.
const inject = async <Args extends unknown[], Result>(
  {
    documentId,
    tabId,
    world = 'ISOLATED',
  }: InjectionTargetType,
  func: (...args: Args) => InjectionType<Result> | Promise<InjectionType<Result>>,
  args: Args,
): Promise<{
  documentId: string | undefined;
  result: Result;
}> => {
  try {
    const [
      frame,
    ] = await browser.scripting.executeScript({
      args,
      func,
      // ! Otherwise the browser waits for a page that may never finish loading.
      injectImmediately: true,
      target: {
        tabId,
        ...documentId !== undefined && {
          documentIds: [
            documentId,
          ],
        },
      },
      world,
    });

    if (!frame?.result) {
      throw new PageError(PageFailure.RESTRICTED);
    }

    if ('error' in frame.result) {
      throw new PageError(FAILURES.get(frame.result.error) ?? PageFailure.UNKNOWN);
    }

    return {
      documentId: frame.documentId,
      result: frame.result.result,
    };
  } catch (e: unknown) {
    throw e instanceof PageError
      ? e
      : new PageError(documentId === undefined ? PageFailure.RESTRICTED : PageFailure.NAVIGATED, {
          cause: e,
        });
  }
};

export const runInPage = async <Args extends unknown[], Result>(
  target: InjectionTargetType,
  func: (...args: Args) => InjectionType<Result> | Promise<InjectionType<Result>>,
  args: Args,
): Promise<Result> => (await inject(target, func, args)).result;

const describeDocumentInPage = (): InjectionType<{
  id: number;
  isLoaded: boolean;
  origin: string;
}> => ({
  result: {
    id: performance.timeOrigin,
    isLoaded: document.readyState === 'complete',
    origin: location.origin,
  },
});

export type PageDocumentType = PageTargetType & {
  // ! Unknown to the oldest browsers: the script then goes to whatever the tab shows.
  documentId?: string;
  id: number;
  isLoaded: boolean;
};

export const readDocument = async (tabId: number): Promise<PageDocumentType> => {
  const {
    documentId,
    result,
  } = await inject({
    tabId,
  }, describeDocumentInPage, []);

  return {
    ...result,
    tabId,
    ...documentId !== undefined && {
      documentId,
    },
  };
};

// ! Asked before a value is sent: a script carries its arguments into whatever site the tab moved to.
export const findDocument = async ({
  origin,
  tabId,
}: PageTargetType): Promise<PageDocumentType> => {
  const found = await readDocument(tabId);

  if (found.origin !== origin) {
    throw new PageError(PageFailure.NAVIGATED);
  }

  return found;
};
