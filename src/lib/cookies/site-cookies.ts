import type { CookieSiteType } from '$lib/site/site.utils';

import type { CookieType } from './cookie.types';
import { isKeptApart, reachesHost } from './cookie-identity.utils';
import { toCookieKey } from './cookie-key.utils';
import {
  isFirstPartyIsolated,
  listCookies,
  listFirstParty,
  listPartition,
} from './cookies';
import { toTopLevelSite } from './site-cookies.utils';

export const listSiteCookies = async ({
  site,
  storeId,
}: CookieSiteType): Promise<CookieType[]> => {
  if (await isFirstPartyIsolated()) {
    const isolated = await listFirstParty(site.domain, storeId);

    return isolated.filter((cookie) => isKeptApart(cookie) || reachesHost(cookie, site.host));
  }

  const topLevelSite = toTopLevelSite(site);
  const [
    own,
    embedded,
  ] = await Promise.all([
    listCookies({
      domain: site.domain,
      storeId,
      topLevelSite,
    }),
    listPartition(topLevelSite, storeId),
  ]);
  const reached = own.filter((cookie) => reachesHost(cookie, site.host));

  return [
    ...new Map([
      ...reached,
      ...embedded,
    ].map((cookie) => [
      toCookieKey(cookie),
      cookie,
    ])).values(),
  ];
};
