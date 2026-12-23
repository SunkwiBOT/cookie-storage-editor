import { readRegistrableDomain } from '$lib/site/site.utils';

import type { CookieType } from './cookie.types';

export type CookieIdentityType = Pick<CookieType, 'domain' | 'firstPartyDomain' | 'hostOnly' | 'name' | 'partitionKey' | 'path'>;

export const toBareDomain = (domain: string): string => domain.replace(/^\./u, '').toLowerCase();

const HOST = /^(?:[\p{L}\p{M}\p{N}_-]+(?:\.[\p{L}\p{M}\p{N}_-]+)*\.?|\[[\da-f:.]+\])$/iu;

// ! `URL` alone would also take a port, a user name or an encoded address, and lead to another host than the one read.
export const toCookieHost = (domain: string): string | null => {
  const bare = toBareDomain(domain);

  return HOST.test(bare) ? URL.parse(`http://${bare}/`)?.hostname ?? null : null;
};

type CookieScopeType = Pick<CookieType, 'domain' | 'hostOnly'>;

// ! The scope the browser stores: always host-only where no subdomain can share the cookie.
export const toCookieScope = (domain: string, isHostOnly: boolean): CookieScopeType | null => {
  const host = toCookieHost(domain);

  if (host === null) {
    return null;
  }

  const hostOnly = isHostOnly || readRegistrableDomain(host) === null;

  return {
    domain: hostOnly ? host : `.${host}`,
    hostOnly,
  };
};

// ! Partitioned, or isolated by Firefox under another first party.
export const isKeptApart = ({
  domain,
  firstPartyDomain,
  partitionKey,
}: Pick<CookieType, 'domain' | 'firstPartyDomain' | 'partitionKey'>): boolean =>
  partitionKey !== undefined ||
  (firstPartyDomain !== undefined && !`.${toBareDomain(domain)}`.endsWith(`.${firstPartyDomain}`));

export const reachesHost = ({
  domain,
  hostOnly,
}: CookieScopeType, host: string): boolean => {
  const bare = toBareDomain(domain);

  return host === bare || (!hostOnly && host.endsWith(`.${bare}`));
};

export const isSameCookie = (first: CookieIdentityType, second: CookieIdentityType): boolean =>
  first.name === second.name &&
  first.path === second.path &&
  first.hostOnly === second.hostOnly &&
  toBareDomain(first.domain) === toBareDomain(second.domain) &&
  first.firstPartyDomain === second.firstPartyDomain &&
  first.partitionKey?.topLevelSite === second.partitionKey?.topLevelSite &&
  (first.partitionKey?.hasCrossSiteAncestor ?? false) === (second.partitionKey?.hasCrossSiteAncestor ?? false);

export const toCookieUrl = ({
  domain,
  path,
  secure,
}: Pick<CookieType, 'domain' | 'path' | 'secure'>): string =>
  `${secure ? 'https' : 'http'}://${toBareDomain(domain)}${path}`;
