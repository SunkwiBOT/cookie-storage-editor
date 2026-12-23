import { CookieSameSite } from '$lib/cookies/cookie.types';
import {
  reachesHost,
  toBareDomain,
  toCookieScope,
} from '$lib/cookies/cookie-identity.utils';
import { toCookieKey } from '$lib/cookies/cookie-key.utils';
import { readNameAttributes } from '$lib/cookies/cookie-validation.utils';
import { toTopLevelSite } from '$lib/cookies/site-cookies.utils';
import type { SiteType } from '$lib/site/site.utils';

import { toEntryName } from './import-cookie.utils';
import {
  type ImportedCookieType,
  type ImportedStorageType,
  ImportProblem,
  type ImportProblemType,
  type ImportResultType,
} from './transfer.types';

// ! `id` is an origin when a storage of the file names it, else the host of its cookies.
export type ImportSourceType = {
  host: string;
  id: string;
};

const toSource = (origin: string): ImportSourceType => ({
  host: URL.parse(origin)?.hostname ?? origin,
  id: origin,
});

const reaches = ({
  domain,
  hostOnly,
}: ImportedCookieType, host: string): boolean => domain === undefined || reachesHost({
  domain,
  hostOnly,
}, host);

// ! In the partition of this site, the cookie of an embedded site exists nowhere else.
const isOwn = (cookie: ImportedCookieType, site: SiteType): boolean =>
  reaches(cookie, site.host) || cookie.partitionKey?.topLevelSite === toTopLevelSite(site);

export const listImportSources = ({
  cookies,
  localStorage,
  origin,
  sessionStorage,
}: ImportResultType, site: SiteType): ImportSourceType[] => {
  if (origin !== undefined) {
    return origin === site.origin
      ? []
      : [
          toSource(origin),
        ];
  }

  const origins = new Set([
    ...localStorage,
    ...sessionStorage,
  ].map((storage) => storage.origin).filter((source) => source !== undefined));
  const sources = [
    ...origins,
  ].map(toSource);
  const hosts = new Set<string>();
  // ! The domains above each host, looked up rather than searched: a file may name tens of thousands of hosts.
  const reached = new Set<string>();

  const markHost = (host: string): void => {
    const labels = host.split('.');

    hosts.add(host);

    for (let start = 0; start < labels.length; start += 1) {
      reached.add(labels.slice(start).join('.'));
    }
  };

  const addHost = (host: string): void => {
    sources.push({
      host,
      id: host,
    });
    markHost(host);
  };

  markHost(site.host);

  for (const {
    host,
  } of sources) {
    markHost(host);
  }

  const listDomains = (isHostOnly: boolean): string[] => cookies
    .filter(({
      hostOnly,
    }) => hostOnly === isHostOnly)
    .map(({
      domain,
    }) => domain)
    .filter((domain) => domain !== undefined)
    .map(toBareDomain);

  for (const domain of listDomains(true)) {
    if (!hosts.has(domain)) {
      addHost(domain);
    }
  }

  // ! A cookie that reaches the subdomains belongs to each host already found there.
  for (const domain of listDomains(false)) {
    if (!reached.has(domain)) {
      addHost(domain);
    }
  }

  return sources.filter(({
    id,
  }) => id !== site.origin);
};

export const listForeignHosts = ({
  cookies,
}: ImportResultType, site: SiteType): string[] => [
  ...new Set(cookies.filter((cookie) => !isOwn(cookie, site)).map(({
    domain = '',
  }) => toBareDomain(domain))),
];

// ! Browsers send `Secure` cookies there over plain HTTP too.
const LOCAL_HOST = /^(?:(?:.+\.)?localhost|127(?:\.\d+){3}|\[::1\])$/u;

const needsSecure = ({
  name,
  partitionKey,
  sameSite,
}: ImportedCookieType): boolean =>
  sameSite === CookieSameSite.NONE || partitionKey !== undefined || readNameAttributes(name).secure;

// ! What the user asked to bring here wins over what the file already holds for this site.
const OWN_CLOSENESS = -1;

const moveCookie = (cookie: ImportedCookieType, site: SiteType): ImportedCookieType | null => {
  const {
    domain,
    host,
    origin,
  } = site;
  const {
    firstPartyDomain: _,
    partitionKey,
    ...own
  } = cookie;
  const isPlain = origin.startsWith('http:');

  if (isPlain && cookie.secure && needsSecure(cookie) && !LOCAL_HOST.test(host)) {
    return null;
  }

  return {
    ...own,
    ...toCookieScope(cookie.hostOnly ? host : domain, cookie.hostOnly),
    secure: cookie.secure && (!isPlain || needsSecure(cookie)),
    ...partitionKey && {
      partitionKey: {
        topLevelSite: toTopLevelSite(site),
      },
    },
  };
};

export const moveImport = (result: ImportResultType, source: ImportSourceType, site: SiteType): ImportResultType => {
  const moves = new Map<string, {
    closeness: number;
    cookie: ImportedCookieType;
  }>();
  const problems: ImportProblemType[] = [
    ...result.problems,
  ];

  // ! Cookies of one name on `.a.test` and `.b.a.test` land on one domain: the site read the closest first.
  const addMoved = (cookie: ImportedCookieType, closeness: number): void => {
    const key = toCookieKey({
      ...cookie,
      domain: cookie.domain ?? site.host,
    });
    const other = moves.get(key);

    if (other) {
      problems.push({
        entry: toEntryName(cookie),
        problem: ImportProblem.MERGED,
      });
    }

    if (!other || closeness > other.closeness) {
      moves.set(key, {
        closeness,
        cookie,
      });
    }
  };

  const leftOut = new Set<string>();

  for (const cookie of result.cookies) {
    if (reaches(cookie, source.host)) {
      const moved = moveCookie(cookie, site);

      if (moved) {
        addMoved(moved, toBareDomain(cookie.domain ?? source.host).length);
      } else {
        problems.push({
          entry: toEntryName(cookie),
          problem: ImportProblem.NEEDS_HTTPS,
        });
      }
    } else if (isOwn(cookie, site)) {
      addMoved(cookie, OWN_CLOSENESS);
    } else {
      leftOut.add(toBareDomain(cookie.domain ?? ''));
    }
  }

  const moveStorage = (storages: ImportedStorageType[]): ImportedStorageType[] => {
    const own = storages.filter(({
      origin,
    }) => origin === site.origin);
    const moved = storages.filter(({
      origin,
    }) => origin === undefined || origin === source.id);

    for (const {
      origin,
    } of storages) {
      if (origin !== undefined && origin !== source.id && origin !== site.origin) {
        leftOut.add(origin);
      }
    }

    return [
      ...own,
      ...moved,
    ].map(({
      items,
    }) => ({
      items,
      origin: site.origin,
    }));
  };

  return {
    ...result,
    cookies: [
      ...moves.values(),
    ].map(({
      cookie,
    }) => cookie),
    localStorage: moveStorage(result.localStorage),
    origin: site.origin,
    problems: [
      ...problems,
      ...[
        ...leftOut,
      ].map((entry) => ({
        entry,
        problem: ImportProblem.OTHER_SITE,
      })),
    ],
    sessionStorage: moveStorage(result.sessionStorage),
  };
};
