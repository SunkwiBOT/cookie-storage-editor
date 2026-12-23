import {
  type CookiePartitionKeyType,
  CookieSameSite,
  type CookieType,
} from '$lib/cookies/cookie.types';
import { toBareDomain, toCookieScope } from '$lib/cookies/cookie-identity.utils';
import {
  CookieIssue,
  findCookieIssues,
  readNameAttributes,
} from '$lib/cookies/cookie-validation.utils';

import {
  type ImportedCookieType,
  ImportProblem,
  type ImportProblemType,
} from './transfer.types';

export type JsonObjectType = Record<string, unknown>;

export const isRecord = (value: unknown): value is JsonObjectType =>
  typeof value === 'object' && value !== null && !Array.isArray(value);

const SAME_SITE_VALUES: ReadonlyMap<string, CookieSameSite> = new Map([
  [
    'lax',
    CookieSameSite.LAX,
  ],
  [
    'no_restriction',
    CookieSameSite.NONE,
  ],
  [
    'none',
    CookieSameSite.NONE,
  ],
  [
    'strict',
    CookieSameSite.STRICT,
  ],
]);

const readSameSite = (value: unknown): CookieSameSite =>
  (typeof value === 'string' ? SAME_SITE_VALUES.get(value.toLowerCase()) : undefined) ?? CookieSameSite.UNSPECIFIED;

const readPartitionKey = (cookie: JsonObjectType): CookiePartitionKeyType | undefined => {
  const {
    _crHasCrossSiteAncestor: playwrightAncestor,
    partitionKey,
  } = cookie;

  if (typeof partitionKey === 'string' && partitionKey) {
    return {
      topLevelSite: partitionKey,
      ...typeof playwrightAncestor === 'boolean' && {
        hasCrossSiteAncestor: playwrightAncestor,
      },
    };
  }

  if (!isRecord(partitionKey)) {
    return undefined;
  }

  const topLevelSite = partitionKey.topLevelSite ?? partitionKey.sourceOrigin;

  return typeof topLevelSite === 'string' && topLevelSite
    ? {
        topLevelSite,
        ...typeof partitionKey.hasCrossSiteAncestor === 'boolean' && {
          hasCrossSiteAncestor: partitionKey.hasCrossSiteAncestor,
        },
      }
    : undefined;
};

const readExpiration = (cookie: JsonObjectType): number | null | undefined => {
  const raw = cookie.expirationDate ?? cookie.expires;

  if (cookie.session === true || raw === undefined || raw === null || raw === '') {
    return undefined;
  }

  const seconds = typeof raw === 'string' || typeof raw === 'number' ? Number(raw) : Number.NaN;

  if (!Number.isFinite(seconds)) {
    return null;
  }

  // ! Playwright, Puppeteer and the DevTools protocol write -1 for a session cookie; their 0 is an expired one.
  return seconds === -1 ? undefined : seconds;
};

const readValue = (value: unknown): string | null => {
  if (value === undefined || value === null) {
    return '';
  }

  return typeof value === 'string' || typeof value === 'number' || typeof value === 'boolean' ? String(value) : null;
};

// ! The shapes of the extension API, Playwright, Puppeteer and the DevTools protocol.
export const readJsonCookie = (cookie: unknown, position: number): ImportedCookieType | ImportProblemType => {
  const at = String(position);

  if (!isRecord(cookie)) {
    return {
      entry: at,
      problem: ImportProblem.NOT_AN_OBJECT,
    };
  }

  const {
    domain,
    firstPartyDomain,
    hostOnly,
    httpOnly,
    name,
    path,
    secure,
  } = cookie;

  if (typeof name !== 'string') {
    return {
      entry: at,
      problem: ImportProblem.MISSING_NAME,
    };
  }

  const entry = name || at;
  const value = readValue(cookie.value);

  if (value === null) {
    return {
      entry,
      problem: ImportProblem.INVALID_VALUE,
    };
  }

  const expirationDate = readExpiration(cookie);

  if (expirationDate === null) {
    return {
      entry,
      problem: ImportProblem.INVALID_EXPIRATION,
    };
  }

  const implied = readNameAttributes(name);
  const partitionKey = readPartitionKey(cookie);
  const typedDomain = typeof domain === 'string' ? domain : '';
  const isHostOnly = typeof hostOnly === 'boolean' ? hostOnly : !typedDomain.startsWith('.');
  const scope = typedDomain === ''
    ? {
        hostOnly: isHostOnly,
      }
    : toCookieScope(typedDomain, isHostOnly);

  if (!scope) {
    return {
      entry,
      problem: ImportProblem.INVALID_DOMAIN,
    };
  }

  return {
    ...scope,
    httpOnly: typeof httpOnly === 'boolean' ? httpOnly : implied.httpOnly,
    name,
    path: typeof path === 'string' && path ? path : '/',
    sameSite: readSameSite(cookie.sameSite),
    secure: typeof secure === 'boolean' ? secure : implied.secure,
    value,
    ...expirationDate !== undefined && {
      expirationDate,
    },
    // ! Elsewhere, the cookie would be written without it: a cookie of another site must be seen as such.
    ...import.meta.env.FIREFOX && typeof firstPartyDomain === 'string' && firstPartyDomain && {
      firstPartyDomain,
    },
    ...partitionKey && {
      partitionKey,
    },
  };
};

export const toEntryName = ({
  domain = '',
  name,
}: Pick<ImportedCookieType, 'domain' | 'name'>): string => name || toBareDomain(domain);

export const findImportProblem = (cookie: CookieType): Pick<ImportProblemType, 'issue' | 'problem'> | null => {
  const [
    issue,
  ] = findCookieIssues(cookie);

  if (issue === undefined) {
    return null;
  }

  return issue === CookieIssue.EXPIRED
    ? {
        problem: ImportProblem.EXPIRED,
      }
    : {
        issue,
        problem: ImportProblem.REFUSED,
      };
};
