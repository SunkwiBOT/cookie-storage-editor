import { locksItem, toLockTest } from '$lib/locks/locks';
import type { CookieSiteType } from '$lib/site/site.utils';

import type { CookieType } from './cookie.types';
import { forEachCookie } from './cookie-changes';
import { toCookieKey } from './cookie-key.utils';
import { isExpired } from './cookie-validation.utils';
import { deleteCookie, saveCookie } from './cookies';
import { listSiteCookies } from './site-cookies';

type CookieReplacementType = {
  former: CookieType[];
  isPageSilent: boolean;
  // ! Those the browser did not write or delete: tried once more.
  refused: CookieType[];
  wanted: CookieType[];
};

type ReturnedCookiesType = {
  failed: number;
  hasReturned: boolean;
};

const toMap = (cookies: CookieType[]): Map<string, CookieType> => new Map(cookies.map((cookie) => [
  toCookieKey(cookie),
  cookie,
]));

// ! A page that is not silent may have renewed its former session itself: whatever differs is undone.
export const undoReturnedCookies = async (target: CookieSiteType, {
  former,
  isPageSilent,
  refused,
  wanted,
}: CookieReplacementType): Promise<ReturnedCookiesType> => {
  const {
    storeId,
  } = target;
  const isKept = toLockTest(await locksItem.getValue(), storeId);
  const formerCookies = toMap(former.filter((cookie) => !isKept(cookie)));
  const wantedCookies = toMap(wanted.filter((cookie) => !isExpired(cookie) && !isKept(cookie)));
  const refusedKeys = new Set(refused.map(toCookieKey));
  const currentCookies = toMap((await listSiteCookies(target)).filter((cookie) => !isKept(cookie)));
  const changed = [
    ...new Set([
      ...formerCookies.keys(),
      ...wantedCookies.keys(),
      ...isPageSilent ? [] : currentCookies.keys(),
    ]),
  ].filter((key) => currentCookies.get(key)?.value !== wantedCookies.get(key)?.value);
  // ! After a silent page, any other value is most likely a new one of the site.
  const returned = changed.filter((key) => {
    const current = currentCookies.get(key);

    return !isPageSilent || (current && current.value === formerCookies.get(key)?.value);
  });
  const undone = new Set([
    ...returned,
    ...changed.filter((key) => refusedKeys.has(key)),
  ]);

  const failures = await forEachCookie([
    ...undone,
  ], async (key) => {
    const current = currentCookies.get(key);
    const next = wantedCookies.get(key);

    if (next) {
      await saveCookie(next, {
        overwrite: true,
        storeId,
      });
    } else if (current) {
      await deleteCookie(current, storeId);
    }
  });

  return {
    failed: failures.length,
    hasReturned: returned.some((key) => !refusedKeys.has(key)),
  };
};
