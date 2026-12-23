import { type CookieIdentityType, toBareDomain } from './cookie-identity.utils';

export const toCookieKey = ({
  domain,
  firstPartyDomain,
  hostOnly,
  name,
  partitionKey,
  path,
}: CookieIdentityType): string => JSON.stringify([
  name,
  toBareDomain(domain),
  hostOnly,
  path,
  partitionKey?.topLevelSite ?? '',
  partitionKey?.hasCrossSiteAncestor ?? false,
  firstPartyDomain ?? '',
]);
