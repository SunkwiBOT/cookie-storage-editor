import { type Browser, browser } from 'wxt/browser';

import { CookieError, CookieFailure } from '$lib/cookies/cookies';
import { PageError, PageFailure } from '$lib/page/run-in-page';

import { ENGINE, type EngineType } from './engine';

const ENGINE_MESSAGE = 'engine-call';

// ! Sent as JSON both ways: Chrome replaces text that is not valid Unicode.
type EngineCallType = {
  args: string;
  method: string;
  type: typeof ENGINE_MESSAGE;
};

type EngineAnswerType = {
  failure: string | null;
  message: string;
} | {
  value?: unknown;
};

const isEngineCall = (message: unknown): message is EngineCallType =>
  typeof message === 'object' && message !== null && 'type' in message && message.type === ENGINE_MESSAGE;

const answer = async ({
  args,
  method,
}: EngineCallType): Promise<EngineAnswerType> => {
  try {
    const run = new Map<string, (...args: never[]) => unknown>(Object.entries(ENGINE)).get(method);

    if (!run) {
      throw new Error(`Unknown engine method ${method}.`);
    }

    return {
      value: await (run as (...args: unknown[]) => unknown)(...JSON.parse(args) as unknown[]),
    };
  } catch (e: unknown) {
    return {
      failure: e instanceof CookieError || e instanceof PageError ? e.failure : null,
      message: e instanceof Error ? e.message : String(e),
    };
  }
};

// ! A script injected in a site's page has the same `sender.id`: only the address tells it apart.
export const listenToEngineCalls = (): void => {
  const ownAddress = browser.runtime.getURL('/');

  browser.runtime.onMessage.addListener((
    message: unknown,
    sender: Browser.runtime.MessageSender,
    respond: (response: string) => void,
  ) => {
    if (!isEngineCall(message) || sender.id !== browser.runtime.id || !sender.url?.startsWith(ownAddress)) {
      return false;
    }

    void answer(message).then((response) => {
      respond(JSON.stringify(response));
    });

    return true;
  });
};

const COOKIE_FAILURES: readonly string[] = Object.values(CookieFailure);
const PAGE_FAILURES: readonly string[] = Object.values(PageFailure);
const isCookieFailure = (failure: string | null): failure is CookieFailure =>
  failure !== null && COOKIE_FAILURES.includes(failure);
const isPageFailure = (failure: string | null): failure is PageFailure =>
  failure !== null && PAGE_FAILURES.includes(failure);

const NOT_RECEIVED = 'Receiving end does not exist';

// ! Firefox 140 refuses a message sent while the background falls asleep. Nobody received it: it cannot run twice.
const send = async (call: EngineCallType): Promise<string> => {
  try {
    return await browser.runtime.sendMessage<EngineCallType, string>(call);
  } catch (e: unknown) {
    if (e instanceof Error && e.message.includes(NOT_RECEIVED)) {
      return browser.runtime.sendMessage<EngineCallType, string>(call);
    }

    throw e;
  }
};

const relay = async (method: string, args: unknown[]): Promise<unknown> => {
  const last = args.findLastIndex((argument) => argument !== undefined);
  const response = JSON.parse(await send({
    args: JSON.stringify(args.slice(0, last + 1)),
    method,
    type: ENGINE_MESSAGE,
  })) as EngineAnswerType;

  if (!('message' in response)) {
    return response.value;
  }

  if (isCookieFailure(response.failure)) {
    throw new CookieError(response.failure);
  }

  throw isPageFailure(response.failure) ? new PageError(response.failure) : new Error(response.message);
};

// ! Several steps, or a list rewritten whole: a popup may close halfway, the background goes on. It alone has the key.
const BACKGROUND_METHODS: ReadonlySet<string> = new Set<keyof EngineType>([
  'applyImport',
  'clearCookies',
  'clearSite',
  'deleteProfile',
  'deleteUserCookie',
  'dropPendingImport',
  'importProfile',
  'keepPendingImport',
  'lockCookie',
  'readProfileFile',
  'renameProfile',
  'restoreProfile',
  'resumeLock',
  'saveProfile',
  'saveUserCookie',
  'takePendingImport',
  'unlockCookie',
  'updateProfile',
]);

export const PAGE_ENGINE: EngineType = new Proxy(ENGINE, {
  get: (engine, method) => BACKGROUND_METHODS.has(String(method))
    ? (...args: unknown[]) => relay(String(method), args)
    : Reflect.get(engine, method) as unknown,
});
