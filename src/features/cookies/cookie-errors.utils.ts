import type { MessageKeyType } from '$i18n/translator';
import type { CookieType } from '$lib/cookies/cookie.types';
import { toCookieHost } from '$lib/cookies/cookie-identity.utils';
import { CookieIssue, findCookieIssues } from '$lib/cookies/cookie-validation.utils';

export enum CookieField {
  DOMAIN = 'domain',
  EXPIRES = 'expires',
  NAME = 'name',
  PATH = 'path',
  SAME_SITE = 'same-site',
  VALUE = 'value',
}

const ISSUE_FIELDS: Readonly<Record<CookieIssue, CookieField>> = {
  [CookieIssue.EMPTY]: CookieField.NAME,
  [CookieIssue.EXPIRED]: CookieField.EXPIRES,
  [CookieIssue.HOST_PREFIX]: CookieField.NAME,
  [CookieIssue.HTTP_PREFIX]: CookieField.NAME,
  [CookieIssue.INVALID_NAME]: CookieField.NAME,
  [CookieIssue.INVALID_PATH]: CookieField.PATH,
  [CookieIssue.INVALID_VALUE]: CookieField.VALUE,
  [CookieIssue.PARTITIONED_NOT_SECURE]: CookieField.SAME_SITE,
  [CookieIssue.SAME_SITE_NOT_SECURE]: CookieField.SAME_SITE,
  [CookieIssue.SECURE_PREFIX]: CookieField.NAME,
  [CookieIssue.TOO_LONG]: CookieField.VALUE,
};

export type CookieErrorsType = Partial<Record<CookieField, MessageKeyType>>;

export const findCookieErrors = (cookie: CookieType, isJsonBroken: boolean): CookieErrorsType => {
  const errors = new Map<CookieField, MessageKeyType>();

  for (const issue of findCookieIssues(cookie)) {
    const field = ISSUE_FIELDS[issue];

    if (!errors.has(field)) {
      errors.set(field, `issue.${issue}`);
    }
  }

  if (isJsonBroken) {
    errors.set(CookieField.VALUE, 'issue.invalid-json');
  }

  if (Number.isNaN(cookie.expirationDate)) {
    errors.set(CookieField.EXPIRES, 'issue.invalid-date');
  }

  if (toCookieHost(cookie.domain) === null) {
    errors.set(CookieField.DOMAIN, 'issue.invalid-domain');
  }

  return Object.fromEntries(errors);
};
