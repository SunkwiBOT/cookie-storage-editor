import { reachesHost } from '$lib/cookies/cookie-identity.utils';
import { toCookieKey } from '$lib/cookies/cookie-key.utils';

import { isRecord, readJsonCookie } from './import-cookie.utils';
import {
  type ImportedCookieType,
  ImportProblem,
  type ImportProblemType,
} from './transfer.types';

type HarCookiesType = {
  cookies: ImportedCookieType[];
  problems: ImportProblemType[];
};

type FoundCookieType = ImportedCookieType & {
  domain: string;
};

const listRows = (message: unknown): unknown[] =>
  isRecord(message) && Array.isArray(message.cookies) ? message.cookies : [];

type HarEventType = {
  isReceived: boolean;
  rows: unknown[];
  time: number;
  url: URL;
};

// ! Requests overlap: a cookie counts from when it was sent or received, not from its entry's place in the file.
const listEvents = (entries: unknown[]): HarEventType[] => entries.filter(isRecord).flatMap((entry) => {
  const {
    request,
    response,
    startedDateTime,
    time: duration,
  } = entry;
  const url = isRecord(request) && typeof request.url === 'string' ? URL.parse(request.url) : null;

  if (!url) {
    return [];
  }

  const start = typeof startedDateTime === 'string' ? Date.parse(startedDateTime) || 0 : 0;

  return [
    {
      isReceived: false,
      rows: listRows(request),
      time: start,
      url,
    },
    {
      isReceived: true,
      rows: listRows(response),
      time: start + (typeof duration === 'number' ? Math.max(duration, 0) : 0),
      url,
    },
  ];
}).toSorted((first, second) => first.time - second.time);

const toSeconds = (expires: unknown): unknown => {
  const time = typeof expires === 'string' ? Date.parse(expires) : Number.NaN;

  return Number.isNaN(time) ? expires : Math.trunc(time / 1000);
};

// ! Where a cookie applies when the site gives no path.
const toDefaultPath = ({
  pathname,
}: URL): string => pathname.slice(0, pathname.lastIndexOf('/')) || '/';

const isSentTo = ({
  domain,
  hostOnly,
  path,
}: FoundCookieType, {
  hostname,
  pathname,
}: URL): boolean => reachesHost({
  domain,
  hostOnly,
}, hostname) && (pathname === path || pathname.startsWith(path.endsWith('/') ? path : `${path}/`));

export const readHarCookies = (entries: unknown[]): HarCookiesType => {
  const found = new Map<string, FoundCookieType>();
  const keysByName = new Map<string, Set<string>>();
  const superseded = new Set<string>();
  const problems: ImportProblemType[] = [];
  let position = 0;

  // ! A browser sends the namesakes with the longest path first: each row is the next one.
  const findSent = (name: string, url: URL, matched: ReadonlySet<string>): FoundCookieType | undefined => {
    let closest: FoundCookieType | undefined;

    for (const key of keysByName.get(name) ?? []) {
      const cookie = matched.has(key) ? undefined : found.get(key);

      if (cookie && isSentTo(cookie, url) && cookie.path.length > (closest?.path.length ?? 0)) {
        closest = cookie;
      }
    }

    return closest;
  };

  const read = (row: unknown, {
    isReceived,
    url,
  }: HarEventType, matched: Set<string>): void => {
    position += 1;

    const source = isRecord(row) ? row : null;
    const hasDomain = typeof source?.domain === 'string' && source.domain !== '';
    const isBare = !isReceived && !hasDomain;
    const cookie = readJsonCookie(source
      ? {
          ...source,
          expires: toSeconds(source.expires),
          // ! A received cookie that names a domain, dot or not, reaches its subdomains.
          ...isReceived && {
            hostOnly: !hasDomain,
          },
          ...isBare && url.protocol === 'https:' && {
            secure: source.secure ?? true,
          },
        }
      : row, position);

    if ('problem' in cookie) {
      problems.push(cookie);

      return;
    }

    const {
      name,
    } = cookie;
    const known = isBare ? findSent(name, url, matched) : undefined;
    const complete: FoundCookieType = known
      ? {
          ...known,
          value: cookie.value,
        }
      : {
          ...cookie,
          domain: cookie.domain ?? url.hostname,
          path: isReceived && !source?.path ? toDefaultPath(url) : cookie.path,
        };
    const key = toCookieKey(complete);

    if (isBare && matched.has(key)) {
      problems.push({
        entry: name,
        problem: ImportProblem.MERGED,
      });

      return;
    }

    matched.add(key);

    const previous = found.get(key);

    if (previous && previous.value !== complete.value && !superseded.has(name)) {
      superseded.add(name);
      problems.push({
        entry: name,
        problem: ImportProblem.SUPERSEDED,
      });
    }

    found.set(key, complete);

    const keys = keysByName.get(name) ?? new Set();

    keysByName.set(name, keys.add(key));
  };

  for (const event of listEvents(entries)) {
    const matched = new Set<string>();

    for (const row of event.rows) {
      read(row, event, matched);
    }
  }

  return {
    cookies: [
      ...found.values(),
    ],
    problems,
  };
};
