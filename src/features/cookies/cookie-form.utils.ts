import { toValueDraft, type ValueDraftType } from '$features/entries/value.utils';
import { CookieSameSite, type CookieType } from '$lib/cookies/cookie.types';
import { toBareDomain } from '$lib/cookies/cookie-identity.utils';

import { readLocalDate, toUtcDate } from './local-date.utils';

export type CookieDraftType = Pick<CookieType, 'hostOnly' | 'httpOnly' | 'name' | 'partitionKey' | 'path' | 'sameSite' | 'secure'> & {
  domain: string;
  expires: string;
  isSession: boolean;
  value: ValueDraftType;
};

const YEAR_MS = 365 * 24 * 60 * 60 * 1000;

// ! Firefox keeps dates that neither `Date` nor the field can hold.
const MAX_DATE = Date.UTC(9999, 11, 30);

const toLocalDate = (time: number): string => {
  const shown = Math.min(time, MAX_DATE);
  const offset = new Date(shown).getTimezoneOffset() * 60 * 1000;

  return toUtcDate(shown - offset);
};

export const toCookieDraft = (cookie: CookieType): CookieDraftType => ({
  domain: toBareDomain(cookie.domain),
  expires: toLocalDate(cookie.expirationDate === undefined ? Date.now() + YEAR_MS : cookie.expirationDate * 1000),
  hostOnly: cookie.hostOnly,
  httpOnly: cookie.httpOnly,
  isSession: cookie.expirationDate === undefined,
  name: cookie.name,
  partitionKey: cookie.partitionKey,
  path: cookie.path,
  sameSite: cookie.sameSite,
  secure: cookie.secure,
  value: toValueDraft(cookie.value),
});

export const createCookie = (host: string, secure: boolean): CookieType => ({
  domain: host,
  hostOnly: true,
  httpOnly: false,
  name: '',
  path: '/',
  sameSite: CookieSameSite.LAX,
  secure,
  value: '',
});

const readExpiration = ({
  expires,
  isSession,
}: CookieDraftType, previous: CookieType | null): number | undefined => {
  if (isSession) {
    return undefined;
  }

  const kept = previous?.expirationDate;

  // ! The field drops the fraction of a second: an untouched date is written back exactly.
  if (kept !== undefined && toLocalDate(kept * 1000) === expires) {
    return kept;
  }

  // ! `Date` alone would make a date of almost any text.
  return readLocalDate(expires) === null ? Number.NaN : new Date(expires).getTime() / 1000;
};

// ! `expirationDate` is `NaN` while what is typed is no date.
export const toEditedCookie = (draft: CookieDraftType, previous: CookieType | null): CookieType => {
  const domain = toBareDomain(draft.domain.trim());
  const expirationDate = readExpiration(draft, previous);

  return {
    domain: draft.hostOnly ? domain : `.${domain}`,
    hostOnly: draft.hostOnly,
    httpOnly: draft.httpOnly,
    name: draft.name,
    path: draft.path,
    sameSite: draft.sameSite,
    secure: draft.secure,
    value: draft.value.value,
    ...expirationDate !== undefined && {
      expirationDate,
    },
    ...previous?.firstPartyDomain !== undefined && {
      firstPartyDomain: previous.firstPartyDomain,
    },
    ...draft.partitionKey && {
      partitionKey: draft.partitionKey,
    },
  };
};
