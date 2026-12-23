import { CookieSameSite, type CookieType } from './cookie.types';

export enum CookieIssue {
  EMPTY = 'empty',
  EXPIRED = 'expired',
  HOST_PREFIX = 'host-prefix',
  HTTP_PREFIX = 'http-prefix',
  INVALID_NAME = 'invalid-name',
  INVALID_PATH = 'invalid-path',
  INVALID_VALUE = 'invalid-value',
  PARTITIONED_NOT_SECURE = 'partitioned-not-secure',
  SAME_SITE_NOT_SECURE = 'same-site-not-secure',
  SECURE_PREFIX = 'secure-prefix',
  TOO_LONG = 'too-long',
}

export const MAX_NAME_AND_VALUE_BYTES = 4096;

// eslint-disable-next-line no-control-regex -- The characters a cookie may not hold.
const FORBIDDEN_IN_VALUE = /[\u0000-\u0008\u000A-\u001F\u007F;]/u;
const byteLength = (text: string): number => new TextEncoder().encode(text).length;

export const isExpired = ({
  expirationDate,
}: Pick<CookieType, 'expirationDate'>): boolean => expirationDate !== undefined && expirationDate <= Date.now() / 1000;

type RuleType = readonly [
  CookieIssue,
  (cookie: CookieType) => boolean,
];

const hasPrefix = ({
  name,
}: CookieType, ...prefixes: string[]): boolean =>
  prefixes.some((prefix) => name.toLowerCase().startsWith(prefix));

// ! A browser refuses a cookie with one of these prefixes that lacks the attribute.
export const readNameAttributes = (name: string): Pick<CookieType, 'httpOnly' | 'secure'> => {
  const lowered = name.toLowerCase();

  return {
    httpOnly: lowered.startsWith('__http-') || lowered.startsWith('__host-http-'),
    secure: [
      '__secure-',
      '__host-',
      '__http-',
    ].some((prefix) => lowered.startsWith(prefix)),
  };
};

const RULES: readonly RuleType[] = [
  [
    CookieIssue.EMPTY,
    ({
      name,
      value,
    }) => name === '' && value === '',
  ],
  [
    CookieIssue.EXPIRED,
    isExpired,
  ],
  [
    CookieIssue.INVALID_NAME,
    ({
      name,
    }) => name.includes('=') || name !== name.trim() || FORBIDDEN_IN_VALUE.test(name),
  ],
  [
    CookieIssue.INVALID_VALUE,
    ({
      value,
    }) => value !== value.trim() || FORBIDDEN_IN_VALUE.test(value),
  ],
  [
    CookieIssue.INVALID_PATH,
    ({
      path,
    }) => !path.startsWith('/') || FORBIDDEN_IN_VALUE.test(path),
  ],
  [
    CookieIssue.TOO_LONG,
    ({
      name,
      value,
    }) => byteLength(name) + byteLength(value) > MAX_NAME_AND_VALUE_BYTES,
  ],
  [
    CookieIssue.SAME_SITE_NOT_SECURE,
    ({
      sameSite,
      secure,
    }) => sameSite === CookieSameSite.NONE && !secure,
  ],
  [
    CookieIssue.PARTITIONED_NOT_SECURE,
    // ! Firefox keeps every third-party cookie apart, `Partitioned` or not: many have no `Secure`.
    ({
      partitionKey,
      secure,
    }) => !import.meta.env.FIREFOX && partitionKey?.topLevelSite !== undefined && !secure,
  ],
  [
    CookieIssue.SECURE_PREFIX,
    (cookie) => hasPrefix(cookie, '__secure-', '__http-') && !cookie.secure,
  ],
  [
    CookieIssue.HOST_PREFIX,
    (cookie) => hasPrefix(cookie, '__host-') && !(cookie.secure && cookie.hostOnly && cookie.path === '/'),
  ],
  [
    CookieIssue.HTTP_PREFIX,
    (cookie) => hasPrefix(cookie, '__http-', '__host-http-') && !cookie.httpOnly,
  ],
];

// ! Chrome's own refusal carries no reason, and some versions store a cookie the site never receives.
export const findCookieIssues = (cookie: CookieType): CookieIssue[] =>
  RULES.filter(([
    ,
    isBroken,
  ]) => isBroken(cookie)).map(([
    issue,
  ]) => issue);
