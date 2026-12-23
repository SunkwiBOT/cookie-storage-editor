import { parse } from 'tldts';

import type { PageTargetType } from '$lib/page/run-in-page';

export type SiteType = {
  // ! The registrable domain, or the host itself for `localhost` and an IP address.
  domain: string;
  host: string;
  origin: string;
};

export type CookieSiteType = {
  site: SiteType;
  storeId: string;
};

export type SiteTargetType = CookieSiteType & {
  tabId: number;
};

const EDITABLE_PROTOCOLS: ReadonlySet<string> = new Set([
  'http:',
  'https:',
]);

// ! `null` for `localhost`, an IP address or a public suffix, which have no subdomain to share a cookie with.
export const readRegistrableDomain = (host: string): string | null => parse(host, {
  allowPrivateDomains: true,
}).domain;

export const readSiteDomain = (host: string): string => readRegistrableDomain(host) ?? host;

export const toPageTarget = ({
  site: {
    origin,
  },
  tabId,
}: SiteTargetType): PageTargetType => ({
  origin,
  tabId,
});

export const readSite = (address: string | undefined): SiteType | null => {
  const url = address === undefined ? null : URL.parse(address);

  if (!url || !EDITABLE_PROTOCOLS.has(url.protocol)) {
    return null;
  }

  return {
    domain: readSiteDomain(url.hostname),
    host: url.hostname,
    origin: url.origin,
  };
};

// ! Chrome hides the cookies without `Secure` from an `https`-only grant,
// and those of `.example.com` from a `www.example.com` one.
export const toOriginPatterns = ({
  domain,
  host,
}: SiteType): string[] =>
  readRegistrableDomain(host) === null
    ? [
        `*://${host}/*`,
      ]
    : [
        `*://*.${domain}/*`,
      ];
