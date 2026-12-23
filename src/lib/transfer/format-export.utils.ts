import {
  type CookiePartitionKeyType,
  CookieSameSite,
  type CookieType,
} from '$lib/cookies/cookie.types';
import { isKeptApart, reachesHost } from '$lib/cookies/cookie-identity.utils';

import {
  NETSCAPE_HEADER,
  NETSCAPE_HTTP_ONLY_PREFIX,
  NETSCAPE_SEPARATOR,
  SITE_FILE_FORMAT,
  SITE_FILE_VERSION,
} from './transfer.constants';
import {
  type ExportFormatType,
  type SiteDataType,
  type StorageItemType,
  TransferFormat,
} from './transfer.types';

const toJson = (content: unknown): string => JSON.stringify(content, null, 2);

const toRecord = (items: StorageItemType[]): Record<string, string> =>
  Object.fromEntries(items.map(({
    key,
    value,
  }) => [
    key,
    value,
  ]));

type ExtensionCookieType = Omit<CookieType, 'partitionKey' | 'sameSite'> & {
  partitionKey: CookiePartitionKeyType | null;
  sameSite: CookieSameSite | null;
  session: boolean;
  storeId: null;
};

// ! The shape Cookie-Editor and EditThisCookie read back.
const toExtensionCookie = (cookie: CookieType): ExtensionCookieType => ({
  ...cookie,
  partitionKey: cookie.partitionKey ?? null,
  sameSite: cookie.sameSite === CookieSameSite.UNSPECIFIED ? null : cookie.sameSite,
  session: cookie.expirationDate === undefined,
  storeId: null,
});

export const formatCookiesJson = (cookies: CookieType[]): string => toJson(cookies.map(toExtensionCookie));

export const formatStorageJson = (items: StorageItemType[]): string => toJson(toRecord(items));

export const formatSiteFile = (origin: string, data: SiteDataType, name?: string): string => toJson({
  cookies: data.cookies.map(toExtensionCookie),
  format: SITE_FILE_FORMAT,
  localStorage: toRecord(data.localStorage),
  name,
  origin,
  sessionStorage: toRecord(data.sessionStorage),
  version: SITE_FILE_VERSION,
});

const PLAYWRIGHT_SAME_SITE: Readonly<Record<CookieSameSite, string>> = {
  [CookieSameSite.LAX]: 'Lax',
  [CookieSameSite.NONE]: 'None',
  [CookieSameSite.STRICT]: 'Strict',
  [CookieSameSite.UNSPECIFIED]: 'Lax',
};

export const formatStorageState = (origin: string, data: SiteDataType): string => toJson({
  cookies: data.cookies.map(({
    domain,
    expirationDate,
    httpOnly,
    name,
    partitionKey,
    path,
    sameSite,
    secure,
    value,
  }) => ({
    domain,
    expires: expirationDate ?? -1,
    httpOnly,
    name,
    path,
    sameSite: PLAYWRIGHT_SAME_SITE[sameSite],
    secure,
    value,
    ...partitionKey?.topLevelSite && {
      _crHasCrossSiteAncestor: partitionKey.hasCrossSiteAncestor ?? false,
      partitionKey: partitionKey.topLevelSite,
    },
  })),
  origins: data.localStorage.length > 0
    ? [
        {
          localStorage: data.localStorage.map(({
            key,
            value,
          }) => ({
            name: key,
            value,
          })),
          origin,
        },
      ]
    : [],
});

// ! cookies.txt cannot say that a cookie is partitioned, and would make an ordinary one of it.
export const isKeptBy = (format: ExportFormatType, cookie: CookieType, host: string | null): boolean => {
  switch (format) {
    case TransferFormat.HEADER: {
      return host !== null && reachesHost(cookie, host) && cookie.partitionKey?.hasCrossSiteAncestor !== true;
    }

    case TransferFormat.NETSCAPE: {
      return !isKeptApart(cookie);
    }

    case TransferFormat.JSON:
    case TransferFormat.STORAGE_STATE: {
      return true;
    }
  }
};

const toFlag = (value: boolean): string => value ? 'TRUE' : 'FALSE';

const toNetscapeLine = (cookie: CookieType): string => [
  `${cookie.httpOnly ? NETSCAPE_HTTP_ONLY_PREFIX : ''}${cookie.domain}`,
  // ! Python (yt-dlp) refuses a file whose second column disagrees with the domain's leading dot.
  toFlag(cookie.domain.startsWith('.')),
  cookie.path,
  toFlag(cookie.secure),
  String(Math.trunc(cookie.expirationDate ?? 0)),
  cookie.name,
  cookie.value,
].join(NETSCAPE_SEPARATOR);

export const formatNetscape = (cookies: CookieType[]): string =>
  `${[
    NETSCAPE_HEADER,
    '',
    ...cookies.filter((cookie) => isKeptBy(TransferFormat.NETSCAPE, cookie, null)).map(toNetscapeLine),
  ].join('\n')}\n`;

export const formatHeader = (cookies: CookieType[], host: string): string =>
  cookies.filter((cookie) => isKeptBy(TransferFormat.HEADER, cookie, host)).map(({
    name,
    value,
  }) => `${name}=${value}`).join('; ');
