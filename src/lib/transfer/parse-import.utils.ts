import { CookieSameSite } from '$lib/cookies/cookie.types';
import { toCookieScope } from '$lib/cookies/cookie-identity.utils';
import { readNameAttributes } from '$lib/cookies/cookie-validation.utils';

import {
  isRecord,
  type JsonObjectType,
  readJsonCookie,
} from './import-cookie.utils';
import { isCurlCommand, readCurlCookies } from './parse-curl.utils';
import { isFetchCall, readFetchCookies } from './parse-fetch.utils';
import { readHarCookies } from './parse-har.utils';
import {
  NETSCAPE_HTTP_ONLY_PREFIX,
  NETSCAPE_SEPARATOR,
  SITE_FILE_FORMAT,
  SITE_FILE_VERSION,
} from './transfer.constants';
import {
  type ImportedCookieType,
  type ImportedStorageType,
  ImportProblem,
  type ImportProblemType,
  type ImportResultType,
  type StorageItemType,
  TransferFormat,
} from './transfer.types';

const NETSCAPE_COLUMNS = 7;
const NETSCAPE_FILE_HEADER = /^# (?:Netscape )?HTTP Cookie File/u;
const LINE_BREAK = /\r?\n/u;
// ! The developer tools copy the name of a header and its value on two lines.
const COOKIE_HEADER = /^\s*(?<received>set-)?cookie(?::(?<value>.*)|\s*)$/iu;
const ANY_HEADER = /^\s*:?[\w-]+:(?:\s|$)/u;

const emptyResult = (format: TransferFormat | null): ImportResultType => ({
  cookies: [],
  format,
  localStorage: [],
  problems: [],
  sessionStorage: [],
});

const failed = (problem: ImportProblem): ImportResultType => ({
  ...emptyResult(null),
  problems: [
    {
      entry: '',
      problem,
    },
  ],
});

const isProblem = (row: ImportedCookieType | ImportProblemType): row is ImportProblemType => 'problem' in row;

const readCookies = (rows: unknown[], result: ImportResultType): void => {
  for (const [
    index,
    row,
  ] of rows.entries()) {
    const cookie = readJsonCookie(row, index + 1);

    if (isProblem(cookie)) {
      result.problems.push(cookie);
    } else {
      result.cookies.push(cookie);
    }
  }
};

const toText = (value: unknown): string | null => {
  if (typeof value === 'string') {
    return value;
  }

  try {
    return JSON.stringify(value);
  } catch (e: unknown) {
    if (e instanceof Error) {
      return null;
    }

    throw e;
  }
};

// ! No format is standard: `{ key: value }`, or `[{ name | key, value }]`.
const readItems = (source: unknown, problems: ImportProblemType[]): StorageItemType[] => {
  const pairs: [
    unknown,
    unknown,
  ][] = Array.isArray(source)
    ? source.map((item: unknown) => isRecord(item)
        ? [
            item.name ?? item.key,
            item.value,
          ]
        : [
            undefined,
            undefined,
          ])
    : Object.entries(isRecord(source) ? source : {});
  const items: StorageItemType[] = [];

  for (const [
    index,
    [
      key,
      value,
    ],
  ] of pairs.entries()) {
    const text = value === undefined ? null : toText(value);

    if (typeof key !== 'string') {
      problems.push({
        entry: String(index + 1),
        problem: ImportProblem.MISSING_NAME,
      });
    } else if (text === null) {
      problems.push({
        entry: key,
        problem: ImportProblem.INVALID_VALUE,
      });
    } else {
      items.push({
        key,
        value: text,
      });
    }
  }

  return items;
};

const readStorage = (source: unknown, origin: unknown, problems: ImportProblemType[]): ImportedStorageType[] => {
  const items = readItems(source, problems);

  return items.length > 0
    ? [
        {
          items,
          ...typeof origin === 'string' && {
            origin,
          },
        },
      ]
    : [];
};

const parseSiteFile = (file: JsonObjectType): ImportResultType => {
  if (typeof file.version === 'number' && file.version > SITE_FILE_VERSION) {
    return failed(ImportProblem.NEWER_VERSION);
  }

  const result = emptyResult(TransferFormat.SITE);

  readCookies(Array.isArray(file.cookies) ? file.cookies : [], result);
  result.localStorage = readStorage(file.localStorage, file.origin, result.problems);
  result.sessionStorage = readStorage(file.sessionStorage, file.origin, result.problems);

  return {
    ...result,
    ...typeof file.name === 'string' && {
      name: file.name,
    },
    ...typeof file.origin === 'string' && {
      origin: file.origin,
    },
  };
};

const parseHar = (entries: unknown[]): ImportResultType => {
  const {
    cookies,
    problems,
  } = readHarCookies(entries);

  return cookies.length === 0 && problems.length === 0
    ? failed(ImportProblem.SANITIZED_HAR)
    : {
        ...emptyResult(TransferFormat.JSON),
        cookies,
        problems,
      };
};

const STORAGE_STATE_READ_FIELDS: ReadonlySet<string> = new Set([
  'localStorage',
  'origin',
]);

const parseStorageState = (file: JsonObjectType): ImportResultType => {
  const result = emptyResult(TransferFormat.STORAGE_STATE);

  readCookies(Array.isArray(file.cookies) ? file.cookies : [], result);

  for (const site of Array.isArray(file.origins) ? file.origins : []) {
    if (!isRecord(site)) {
      continue;
    }

    result.localStorage.push(...readStorage(site.localStorage, site.origin, result.problems));

    const hasMore = Object.entries(site).some(([
      field,
      content,
    ]) =>
      !STORAGE_STATE_READ_FIELDS.has(field) && !(Array.isArray(content) && content.length === 0));

    if (hasMore) {
      result.problems.push({
        entry: typeof site.origin === 'string' ? site.origin : '',
        problem: ImportProblem.UNSUPPORTED_CONTENT,
      });
    }
  }

  return result;
};

const COOKIE_FIELDS = [
  'domain',
  'expirationDate',
  'expires',
  'hostOnly',
  'httpOnly',
  'path',
  'sameSite',
  'secure',
];

const looksLikeCookie = (value: unknown): boolean => isRecord(value) && COOKIE_FIELDS.some((field) => field in value);

const parseJson = (text: string): ImportResultType => {
  let content: unknown;

  try {
    content = JSON.parse(text);
  } catch (e: unknown) {
    // ! Firefox throws an `InternalError` on too deep a nesting.
    if (e instanceof Error) {
      return failed(ImportProblem.INVALID_JSON);
    }

    throw e;
  }

  if (Array.isArray(content)) {
    const result = emptyResult(TransferFormat.JSON);

    if (content.length > 0 && !content.some((row) => looksLikeCookie(row))) {
      result.localStorage = readStorage(content, undefined, result.problems);
    } else {
      readCookies(content, result);
    }

    return result;
  }

  if (!isRecord(content)) {
    return failed(ImportProblem.UNKNOWN_FORMAT);
  }

  if (content.format === SITE_FILE_FORMAT) {
    return parseSiteFile(content);
  }

  if (isRecord(content.log) && Array.isArray(content.log.entries)) {
    return parseHar(content.log.entries);
  }

  if (Array.isArray(content.cookies) || Array.isArray(content.origins)) {
    return parseStorageState(content);
  }

  const result = emptyResult(TransferFormat.JSON);

  // ! Storage keys may be called `name` and `path` too: a cookie alone must also say its value and its domain.
  if (typeof content.name === 'string' && 'value' in content && typeof content.domain === 'string') {
    readCookies([
      content,
    ], result);
  } else {
    result.localStorage = readStorage(content, undefined, result.problems);
  }

  return result;
};

const isTrue = (flag: string | undefined): boolean => flag?.toUpperCase() === 'TRUE';

const readNetscapeLine = (line: string, position: number): ImportedCookieType | ImportProblemType => {
  const httpOnly = line.startsWith(NETSCAPE_HTTP_ONLY_PREFIX);
  const columns = (httpOnly ? line.slice(NETSCAPE_HTTP_ONLY_PREFIX.length) : line).split(NETSCAPE_SEPARATOR);
  const [
    domain = '',
    withSubdomains,
    path,
    secure,
    expires,
    name = '',
    value = '',
  ] = columns;

  // ! curl accepts six columns, the last one being an empty value.
  if (columns.length !== NETSCAPE_COLUMNS && columns.length !== NETSCAPE_COLUMNS - 1) {
    return {
      entry: String(position),
      problem: ImportProblem.WRONG_COLUMN_COUNT,
    };
  }

  const expirationDate = Number(expires);

  if (!Number.isFinite(expirationDate)) {
    return {
      entry: name || String(position),
      problem: ImportProblem.INVALID_EXPIRATION,
    };
  }

  const scope = toCookieScope(domain, !isTrue(withSubdomains) && !domain.startsWith('.'));

  if (!scope) {
    return {
      entry: name || String(position),
      problem: ImportProblem.INVALID_DOMAIN,
    };
  }

  return {
    ...scope,
    httpOnly,
    name,
    path: path || '/',
    sameSite: CookieSameSite.UNSPECIFIED,
    secure: isTrue(secure),
    value,
    ...expirationDate > 0 && {
      expirationDate,
    },
  };
};

const isNetscapeRow = (line: string): boolean =>
  line.trim() !== '' && (line.startsWith(NETSCAPE_HTTP_ONLY_PREFIX) || !line.startsWith('#'));

const parseNetscape = (lines: string[]): ImportResultType => {
  const result = emptyResult(TransferFormat.NETSCAPE);

  for (const [
    index,
    line,
  ] of lines.entries()) {
    if (!isNetscapeRow(line)) {
      continue;
    }

    const cookie = readNetscapeLine(line, index + 1);

    if (isProblem(cookie)) {
      result.problems.push(cookie);
    } else {
      result.cookies.push(cookie);
    }
  }

  return result;
};

// ! Of a whole block of headers, only those named `Cookie` or `Set-Cookie` hold cookies.
const readCookieHeaders = (lines: string[]): string[] => lines.flatMap((line, index) => {
  const header = COOKIE_HEADER.exec(line);

  if (!header) {
    return [];
  }

  const {
    received,
    value = '',
  } = header.groups ?? {};
  const following = lines.slice(index + 1);
  const next = following.findIndex((other) => other.trim() === '' || ANY_HEADER.test(other));
  // ! A terminal cuts a long header into several lines.
  const content = value.trim() === ''
    ? following[0] ?? ''
    : [
        value,
        ...following.slice(0, next === -1 ? undefined : next),
      ].join('');

  // ! After its first pair, a received cookie gives its attributes.
  return received === undefined ? content : content.split(';', 1);
});

const parseHeader = (lines: string[]): ImportResultType => {
  const result = emptyResult(TransferFormat.HEADER);

  for (const pair of lines.flatMap((line) => line.split(';'))) {
    const trimmed = pair.trim();
    const separator = trimmed.indexOf('=');
    const name = trimmed.slice(0, Math.max(separator, 0));

    if (/[\s'"]/u.test(name)) {
      result.problems.push({
        entry: name,
        problem: ImportProblem.INVALID_NAME,
      });
    } else if (name) {
      result.cookies.push({
        ...readNameAttributes(name),
        hostOnly: true,
        name,
        path: '/',
        sameSite: CookieSameSite.UNSPECIFIED,
        value: trimmed.slice(separator + 1),
      });
    } else if (trimmed) {
      result.problems.push({
        entry: trimmed,
        problem: ImportProblem.MISSING_NAME,
      });
    }
  }

  return result.cookies.length > 0 ? result : failed(ImportProblem.UNKNOWN_FORMAT);
};

export const parseImport = (source: string): ImportResultType => {
  const text = source.replace(/^\uFEFF/u, '');
  const start = text.trimStart();

  if (start.startsWith('{') || start.startsWith('[')) {
    return parseJson(text);
  }

  const lines = text.split(LINE_BREAK);
  const isNetscape = lines.some((line) =>
    NETSCAPE_FILE_HEADER.test(line) || line.startsWith(NETSCAPE_HTTP_ONLY_PREFIX) ||
    line.split(NETSCAPE_SEPARATOR).length >= NETSCAPE_COLUMNS - 1);

  if (isNetscape) {
    return parseNetscape(lines);
  }

  if (isCurlCommand(text)) {
    return parseHeader(readCurlCookies(text));
  }

  if (isFetchCall(text)) {
    return parseHeader(readFetchCookies(text));
  }

  const written = lines.filter((line) => !line.startsWith('//'));
  const headers = readCookieHeaders(written);

  return parseHeader(headers.length > 0 ? headers : written);
};
