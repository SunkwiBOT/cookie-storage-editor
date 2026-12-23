import { hasAccess } from '$lib/access/access';
import type { CookieType } from '$lib/cookies/cookie.types';
import { forEachCookie, saveUserCookie } from '$lib/cookies/cookie-changes';
import { toCookieScope, toCookieUrl } from '$lib/cookies/cookie-identity.utils';
import { toCookieKey } from '$lib/cookies/cookie-key.utils';
import { completeCookie, listStoreCookies } from '$lib/cookies/cookies';
import { PageError, PageFailure } from '$lib/page/run-in-page';
import {
  readSite,
  type SiteType,
  toOriginPatterns,
} from '$lib/site/site.utils';
import { changeItems, StorageArea } from '$lib/storage/page-storage';
import type { TabTargetType } from '$lib/tab/tab';

import { findImportProblem, toEntryName } from './import-cookie.utils';
import {
  type ImportedCookieType,
  type ImportedStorageType,
  ImportProblem,
  type ImportProblemType,
  type ImportResultType,
  TransferFormat,
} from './transfer.types';

export type ImportTargetType = Pick<TabTargetType, 'storeId' | 'tabId'> & {
  // ! For the storage items whose file does not name their area.
  area: StorageArea;
  isHeaderWide: boolean;
  // ! `null` for the cookies of any site: storage items are then left out.
  site: SiteType | null;
};

type DeniedImportType = Pick<ImportResultType, 'cookies' | 'localStorage' | 'sessionStorage'> & {
  origins: string[];
};

export type ImportReportType = {
  cookies: number;
  denied: DeniedImportType;
  items: number;
  problems: ImportProblemType[];
};

type ReadyCookieType = {
  cookie: CookieType;
  imported: ImportedCookieType;
  site: SiteType;
};

const toReadyCookie = async (imported: ImportedCookieType, {
  isHeaderWide,
  site: target,
}: ImportTargetType): Promise<Pick<ImportProblemType, 'issue' | 'problem'> | ReadyCookieType> => {
  const domain = imported.domain ?? target?.host;

  if (domain === undefined) {
    return {
      problem: ImportProblem.MISSING_DOMAIN,
    };
  }

  const scope = toCookieScope(domain, imported.domain === undefined ? !isHeaderWide : imported.hostOnly);
  const full = scope && {
    ...imported,
    ...scope,
  };
  const site = full && readSite(toCookieUrl(full));

  if (!site) {
    return {
      problem: ImportProblem.INVALID_DOMAIN,
    };
  }

  return findImportProblem(full) ?? {
    cookie: await completeCookie(full),
    imported,
    site,
  };
};

// ! Written at the same time, two cookies of one identity would leave either: a header names the closest first.
const mergeNamesakes = (
  cookies: ReadyCookieType[],
  format: TransferFormat | null,
  problems: ImportProblemType[],
): ReadyCookieType[] => {
  const isHeader = format === TransferFormat.HEADER;
  const kept = new Map<string, ReadyCookieType>();

  for (const ready of cookies) {
    const key = toCookieKey(ready.cookie);
    const other = kept.get(key);

    if (other && other.cookie.value !== ready.cookie.value) {
      problems.push({
        entry: toEntryName(ready.cookie),
        problem: isHeader ? ImportProblem.MERGED : ImportProblem.SUPERSEDED,
      });
    }

    if (!other || !isHeader) {
      kept.set(key, ready);
    }
  }

  return [
    ...kept.values(),
  ];
};

const importCookies = async (
  {
    cookies,
    format,
  }: ImportResultType,
  target: ImportTargetType,
  report: ImportReportType,
): Promise<void> => {
  const {
    storeId,
  } = target;
  const {
    denied,
    problems,
  } = report;
  const ready: ReadyCookieType[] = [];

  for (const {
    imported,
    read,
  } of await Promise.all(cookies.map(async (imported) => ({
      imported,
      read: await toReadyCookie(imported, target),
    })))) {
    if ('problem' in read) {
      problems.push({
        ...read,
        entry: toEntryName(imported),
      });
    } else {
      ready.push(read);
    }
  }

  const written: CookieType[] = [];

  const write = async ({
    cookie,
    imported,
    site,
  }: ReadyCookieType): Promise<void> => {
    if (await hasAccess([
      `${site.origin}/*`,
    ])) {
      written.push(await saveUserCookie(cookie, {
        overwrite: true,
        storeId,
      }));
    } else {
      denied.cookies.push(imported);
      denied.origins.push(...toOriginPatterns(site));
      problems.push({
        entry: toEntryName(cookie),
        problem: ImportProblem.NO_ACCESS,
      });
    }
  };

  const failures = await forEachCookie(mergeNamesakes(ready, format, problems), write);
  const stored = new Set(written.length > 0 ? (await listStoreCookies(storeId)).map(toCookieKey) : []);
  const dropped = written.filter((cookie) => !stored.has(toCookieKey(cookie)));

  report.cookies = written.length - dropped.length;
  problems.push(...failures.map(({
    cookie: {
      cookie,
    },
  }) => ({
    entry: toEntryName(cookie),
    problem: ImportProblem.REFUSED,
  })), ...dropped.map((cookie) => ({
    entry: toEntryName(cookie),
    problem: ImportProblem.TOO_MANY,
  })));
};

const STORAGE_PROBLEMS: ReadonlyMap<PageFailure, ImportProblem> = new Map([
  [
    PageFailure.BLOCKED,
    ImportProblem.BLOCKED,
  ],
  [
    PageFailure.NAVIGATED,
    ImportProblem.OTHER_SITE,
  ],
  [
    PageFailure.QUOTA,
    ImportProblem.QUOTA,
  ],
  [
    PageFailure.UNKNOWN,
    ImportProblem.REFUSED,
  ],
]);

const importItems = async (
  sources: ImportedStorageType[],
  area: StorageArea,
  {
    site,
    tabId,
  }: ImportTargetType,
  report: ImportReportType,
): Promise<void> => {
  for (const source of sources) {
    const {
      items,
      origin,
    } = source;
    const entry = origin ?? area;

    if (!site || (origin !== undefined && origin !== site.origin)) {
      report.problems.push({
        entry,
        problem: site ? ImportProblem.OTHER_SITE : ImportProblem.COOKIES_ONLY,
      });
      continue;
    }

    try {
      await changeItems({
        area,
        origin: site.origin,
        tabId,
      }, {
        set: items,
      });
      report.items += items.length;
    } catch (e: unknown) {
      if (!(e instanceof PageError)) {
        throw e;
      }

      const origins = toOriginPatterns(site);
      const problem = STORAGE_PROBLEMS.get(e.failure) ??
        (await hasAccess(origins) ? ImportProblem.BLOCKED : ImportProblem.NO_ACCESS);

      report.problems.push({
        entry,
        problem,
      });

      if (problem === ImportProblem.NO_ACCESS) {
        report.denied[area].push(source);
        report.denied.origins.push(...origins);
      }
    }
  }
};

export const applyImport = async (result: ImportResultType, target: ImportTargetType): Promise<ImportReportType> => {
  const report: ImportReportType = {
    cookies: 0,
    denied: {
      cookies: [],
      localStorage: [],
      origins: [],
      sessionStorage: [],
    },
    items: 0,
    problems: [],
  };

  await importCookies(result, target, report);
  await importItems(result.localStorage, target.area, target, report);
  await importItems(result.sessionStorage, StorageArea.SESSION, target, report);

  report.denied.origins = [
    ...new Set(report.denied.origins),
  ];

  return report;
};
