import type { CookieType } from '$lib/cookies/cookie.types';
import type { CookieIssue } from '$lib/cookies/cookie-validation.utils';

export enum TransferFormat {
  HEADER = 'header',
  JSON = 'json',
  NETSCAPE = 'netscape',
  SITE = 'site',
  STORAGE_STATE = 'storage-state',
}

export type ExportFormatType = Exclude<TransferFormat, TransferFormat.SITE>;

export enum ImportProblem {
  BLOCKED = 'blocked',
  COOKIES_ONLY = 'cookies-only',
  EXPIRED = 'expired',
  INVALID_DOMAIN = 'invalid-domain',
  INVALID_EXPIRATION = 'invalid-expiration',
  INVALID_JSON = 'invalid-json',
  INVALID_NAME = 'invalid-name',
  INVALID_VALUE = 'invalid-value',
  MERGED = 'merged',
  MISSING_DOMAIN = 'missing-domain',
  MISSING_NAME = 'missing-name',
  NEEDS_HTTPS = 'needs-https',
  NEWER_VERSION = 'newer-version',
  NO_ACCESS = 'no-access',
  NOT_AN_OBJECT = 'not-an-object',
  OTHER_SITE = 'other-site',
  QUOTA = 'quota',
  REFUSED = 'refused',
  // ! Browsers leave the sensitive data out by default.
  SANITIZED_HAR = 'sanitized-har',
  SUPERSEDED = 'superseded',
  // ! Written, then dropped by the browser: a site may hold only so many cookies.
  TOO_MANY = 'too-many',
  UNKNOWN_FORMAT = 'unknown-format',
  UNSUPPORTED_CONTENT = 'unsupported-content',
  WRONG_COLUMN_COUNT = 'wrong-column-count',
}

export type StorageItemType = {
  key: string;
  value: string;
};

export type SiteDataType = {
  cookies: CookieType[];
  localStorage: StorageItemType[];
  sessionStorage: StorageItemType[];
};

// ! A `Cookie` header gives no `domain`.
export type ImportedCookieType = Omit<CookieType, 'domain'> & {
  domain?: string;
};

export type ImportProblemType = {
  entry: string;
  issue?: CookieIssue;
  problem: ImportProblem;
};

export type ImportedStorageType = {
  items: StorageItemType[];
  origin?: string;
};

export type ImportResultType = {
  cookies: ImportedCookieType[];
  format: TransferFormat | null;
  localStorage: ImportedStorageType[];
  name?: string;
  origin?: string;
  problems: ImportProblemType[];
  sessionStorage: ImportedStorageType[];
};
