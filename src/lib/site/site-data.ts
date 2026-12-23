import { hasAccess } from '$lib/access/access';
import { listSiteCookies } from '$lib/cookies/site-cookies';
import { PageError, PageFailure } from '$lib/page/run-in-page';
import { readStorages } from '$lib/storage/page-storage';
import type { SiteDataType } from '$lib/transfer/transfer.types';

import {
  type SiteTargetType,
  type SiteType,
  toOriginPatterns,
  toPageTarget,
} from './site.utils';

export const readSiteData = async (target: SiteTargetType): Promise<SiteDataType> => {
  const [
    cookies,
    storages,
  ] = await Promise.all([
    listSiteCookies(target),
    readStorages(toPageTarget(target)),
  ]);

  return {
    cookies,
    ...storages,
  };
};

// ! Without access, the browser answers that the site has no cookie.
export const requireCookieAccess = async (site: SiteType): Promise<void> => {
  if (!await hasAccess(toOriginPatterns(site))) {
    throw new PageError(PageFailure.RESTRICTED);
  }
};
