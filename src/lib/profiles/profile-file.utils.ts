import { belongsToSite } from '$lib/cookies/site-cookies.utils';
import type { SiteType } from '$lib/site/site.utils';
import { findImportProblem, toEntryName } from '$lib/transfer/import-cookie.utils';
import {
  type ImportedStorageType,
  ImportProblem,
  type ImportProblemType,
  type ImportResultType,
  type SiteDataType,
  type StorageItemType,
} from '$lib/transfer/transfer.types';

type ProfileContentType = {
  data: SiteDataType;
  problems: ImportProblemType[];
};

// ! Nothing for another site: restoring the profile would sign the user in there unseen.
export const toProfileContent = (result: ImportResultType, site: SiteType): ProfileContentType => {
  const problems = [
    ...result.problems,
  ];

  const cookies = result.cookies.map((imported) => ({
    ...imported,
    domain: imported.domain ?? site.host,
  })).filter((cookie) => {
    if (!belongsToSite(cookie, site)) {
      problems.push({
        entry: toEntryName(cookie),
        problem: ImportProblem.OTHER_SITE,
      });

      return false;
    }

    const problem = findImportProblem(cookie);

    if (problem) {
      problems.push({
        ...problem,
        entry: toEntryName(cookie),
      });

      return false;
    }

    return true;
  });

  const readItems = (storages: ImportedStorageType[]): StorageItemType[] => storages.flatMap(({
    items,
    origin,
  }) => {
    if (origin === undefined || origin === site.origin) {
      return items;
    }

    problems.push({
      entry: origin,
      problem: ImportProblem.OTHER_SITE,
    });

    return [];
  });

  return {
    data: {
      cookies,
      localStorage: readItems(result.localStorage),
      sessionStorage: readItems(result.sessionStorage),
    },
    problems,
  };
};
