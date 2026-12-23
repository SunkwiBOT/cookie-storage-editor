import { type Browser, browser } from 'wxt/browser';

import { readSite } from '$lib/site/site.utils';

import { CookieSameSite, type CookieType } from './cookie.types';
import {
  type CookieIdentityType,
  isSameCookie,
  toBareDomain,
  toCookieScope,
  toCookieUrl,
} from './cookie-identity.utils';

export enum CookieFailure {
  CONFLICT = 'conflict',
  NOT_REMOVED = 'not-removed',
  REFUSED = 'refused',
}

export class CookieError extends Error {
  readonly failure: CookieFailure;

  constructor(failure: CookieFailure, options?: ErrorOptions) {
    super(`Cookie ${failure}`, options);
    this.name = 'CookieError';
    this.failure = failure;
  }
}

type CookieFilterType = {
  domain: string;
  storeId: string;
  topLevelSite: string;
};

// ! Only Firefox knows this field, and Chrome refuses it. `null` asks for every first party.
const toFirstParty = (firstPartyDomain: string | null) => import.meta.env.FIREFOX
  ? {
      firstPartyDomain,
    }
  : {};
const ANY_FIRST_PARTY = toFirstParty(null);
const NO_COOKIE_DOMAIN = 'invalid';

// ! With `privacy.firstparty.isolate`, Firefox refuses a call that names no first party.
export const isFirstPartyIsolated = async (): Promise<boolean> => {
  if (!import.meta.env.FIREFOX) {
    return false;
  }

  try {
    await browser.cookies.getAll({
      domain: NO_COOKIE_DOMAIN,
    });

    return false;
  } catch (e: unknown) {
    if (e instanceof Error) {
      return true;
    }

    throw e;
  }
};

const SAME_SITE_VALUES: ReadonlySet<string> = new Set(Object.values(CookieSameSite));
const isSameSite = (value: string): value is CookieSameSite => SAME_SITE_VALUES.has(value);

type FirefoxCookieType = Browser.cookies.Cookie & {
  firstPartyDomain?: string;
};

export const fromBrowserCookie = ({
  domain,
  expirationDate,
  firstPartyDomain,
  hostOnly,
  httpOnly,
  name,
  partitionKey,
  path,
  sameSite,
  secure,
  value,
}: FirefoxCookieType): CookieType => ({
  domain,
  hostOnly,
  httpOnly,
  name,
  path,
  sameSite: isSameSite(sameSite) ? sameSite : CookieSameSite.UNSPECIFIED,
  secure,
  value,
  ...expirationDate !== undefined && {
    expirationDate,
  },
  ...firstPartyDomain && {
    firstPartyDomain,
  },
  ...partitionKey?.topLevelSite && {
    partitionKey,
  },
});

export const listCookies = async ({
  domain,
  storeId,
  topLevelSite,
}: CookieFilterType): Promise<CookieType[]> => {
  // ! An empty key asks for the partitioned cookies too; without it they are silently left out.
  const cookies = await browser.cookies.getAll({
    ...toFirstParty(''),
    domain,
    partitionKey: {},
    storeId,
  });

  return cookies.map(fromBrowserCookie).filter(({
    partitionKey,
  }) => !partitionKey || partitionKey.topLevelSite === topLevelSite);
};

export const listPartition = async (topLevelSite: string, storeId: string): Promise<CookieType[]> => {
  const cookies = await browser.cookies.getAll({
    ...ANY_FIRST_PARTY,
    partitionKey: {
      topLevelSite,
    },
    storeId,
  });

  return cookies.map(fromBrowserCookie);
};

export const listFirstParty = async (firstPartyDomain: string, storeId: string): Promise<CookieType[]> => {
  const cookies = await browser.cookies.getAll({
    ...toFirstParty(firstPartyDomain),
    storeId,
  });

  return cookies.map(fromBrowserCookie);
};

// ! The browser silently leaves out the sites the extension may not access.
export const listStoreCookies = async (storeId: string): Promise<CookieType[]> => {
  const cookies = await browser.cookies.getAll({
    ...ANY_FIRST_PARTY,
    partitionKey: {},
    storeId,
  });

  return cookies.map(fromBrowserCookie);
};

export const findCookie = async (cookie: CookieIdentityType, storeId: string): Promise<CookieType | undefined> => {
  const cookies = await browser.cookies.getAll({
    ...ANY_FIRST_PARTY,
    domain: toBareDomain(cookie.domain),
    name: cookie.name,
    partitionKey: cookie.partitionKey ?? {},
    storeId,
  });

  return cookies.map(fromBrowserCookie).find((candidate) => isSameCookie(candidate, cookie));
};

const listNamesakes = async (cookie: CookieType, storeId: string): Promise<CookieType[]> => {
  const cookies = await browser.cookies.getAll({
    ...ANY_FIRST_PARTY,
    domain: readSite(toCookieUrl(cookie))?.domain ?? toBareDomain(cookie.domain),
    name: cookie.name,
    partitionKey: {},
    storeId,
  });

  return cookies.map(fromBrowserCookie);
};

// ! The browser answers with a cookie of that name and address, not always the one written.
export const setCookie = async (cookie: CookieType, storeId: string): Promise<CookieType | undefined> => {
  const {
    domain,
    firstPartyDomain = '',
    hostOnly,
    sameSite,
    ...attributes
  } = cookie;
  // ! From an `http` address, the browser refuses to touch a cookie a `Secure` one of the same name covers.
  const isCovered = !cookie.secure && (await listNamesakes(cookie, storeId)).some(({
    secure,
  }) => secure);

  const stored = await browser.cookies.set({
    expirationDate: attributes.expirationDate,
    httpOnly: attributes.httpOnly,
    name: attributes.name,
    partitionKey: attributes.partitionKey,
    path: attributes.path,
    secure: attributes.secure,
    storeId,
    url: toCookieUrl({
      ...cookie,
      secure: cookie.secure || isCovered,
    }),
    value: attributes.value,
    ...toFirstParty(firstPartyDomain),
    // ! Naming a domain, even the page's own, makes a cookie for its subdomains too.
    ...!hostOnly && {
      domain,
    },
    ...sameSite !== CookieSameSite.UNSPECIFIED && {
      sameSite,
    },
  }) as Browser.cookies.Cookie | null | undefined;

  return stored ? fromBrowserCookie(stored) : undefined;
};

const EXPIRED_AT = 1;

// ! In Chrome, `cookies.remove` also deletes the namesakes the address receives. An expired copy replaces one.
export const deleteCookie = async (cookie: CookieType, storeId: string): Promise<void> => {
  try {
    await setCookie({
      ...cookie,
      expirationDate: EXPIRED_AT,
    }, storeId);
  } catch (e: unknown) {
    // ! A stored cookie the browser would refuse today cannot be replaced, only removed.
    if (!(e instanceof Error)) {
      throw e;
    }
  }

  if (await findCookie(cookie, storeId)) {
    const namesakes = (await listNamesakes(cookie, storeId)).filter((namesake) => !isSameCookie(namesake, cookie));

    await browser.cookies.remove({
      name: cookie.name,
      partitionKey: cookie.partitionKey,
      storeId,
      url: toCookieUrl(cookie),
      ...toFirstParty(cookie.firstPartyDomain ?? ''),
    });

    const left = await listNamesakes(cookie, storeId);

    for (const lost of namesakes.filter((namesake) => !left.some((other) => isSameCookie(other, namesake)))) {
      await setCookie(lost, storeId);
    }
  }

  if (await findCookie(cookie, storeId)) {
    throw new CookieError(CookieFailure.NOT_REMOVED);
  }
};

// ! As the browser stores it: a wide cookie of `localhost` would be written, then looked for in vain.
export const toStoredCookie = (cookie: CookieType): CookieType => {
  const scope = toCookieScope(cookie.domain, cookie.hostOnly);

  if (!scope) {
    throw new CookieError(CookieFailure.REFUSED);
  }

  return {
    ...cookie,
    ...scope,
  };
};

// ! Adds what the browser would on its own: the cookie is found again under the identity it is stored with.
export const completeCookie = async (cookie: CookieType): Promise<CookieType> => {
  const {
    firstPartyDomain,
    partitionKey,
    ...own
  } = toStoredCookie(cookie);
  const site = readSite(toCookieUrl(own));

  if (!site) {
    throw new CookieError(CookieFailure.REFUSED);
  }

  if (partitionKey?.topLevelSite !== undefined) {
    return {
      ...own,
      partitionKey: {
        hasCrossSiteAncestor: readSite(partitionKey.topLevelSite)?.domain !== site.domain,
        ...partitionKey,
      },
    };
  }

  return await isFirstPartyIsolated()
    ? {
        ...own,
        firstPartyDomain: firstPartyDomain ?? site.domain,
      }
    : own;
};

export type SaveCookieOptionsType = {
  overwrite: boolean;
  previous?: CookieType;
  storeId: string;
};

// ! Chrome shortens an expiry and escapes a path. The former cookie is deleted last: a refusal loses nothing.
export const saveCookie = async (cookie: CookieType, {
  overwrite,
  previous,
  storeId,
}: SaveCookieOptionsType): Promise<CookieType> => {
  const isMoved = !previous || !isSameCookie(cookie, previous);
  const replaced = isMoved ? await findCookie(cookie, storeId) : undefined;

  if (replaced && !overwrite) {
    throw new CookieError(CookieFailure.CONFLICT);
  }

  let stored: CookieType | undefined;

  try {
    stored = await setCookie(cookie, storeId);
  } catch (e: unknown) {
    throw new CookieError(CookieFailure.REFUSED, {
      cause: e,
    });
  }

  const saved = await findCookie(cookie, storeId) ?? stored;

  if (!saved || saved.value !== cookie.value || !isSameCookie({
    ...saved,
    path: cookie.path,
  }, cookie)) {
    throw new CookieError(CookieFailure.REFUSED);
  }

  if (previous && !isSameCookie(saved, previous)) {
    try {
      await deleteCookie(previous, storeId);
    } catch (e: unknown) {
      await (replaced ? setCookie(replaced, storeId) : deleteCookie(saved, storeId));

      throw e;
    }
  }

  return saved;
};
