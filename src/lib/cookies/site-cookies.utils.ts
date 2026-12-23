import type { SiteType } from '$lib/site/site.utils';

import {
  type CookieIdentityType,
  isKeptApart,
  reachesHost,
} from './cookie-identity.utils';

export const toTopLevelSite = ({
  domain,
  origin,
}: SiteType): string => `${new URL(origin).protocol}//${domain}`;

export const belongsToSite = (cookie: CookieIdentityType, site: SiteType): boolean => {
  const {
    firstPartyDomain,
    partitionKey,
  } = cookie;

  if (partitionKey) {
    return partitionKey.topLevelSite === toTopLevelSite(site);
  }

  return isKeptApart(cookie) ? firstPartyDomain === site.domain : reachesHost(cookie, site.host);
};
