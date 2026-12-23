import type { CookieType } from '$lib/cookies/cookie.types';
import { undoReturnedCookies } from '$lib/cookies/returned-cookies';
import { EVERY_AREA, reloadChangedPage } from '$lib/page/reload-page';
import { PageError, PageFailure } from '$lib/page/run-in-page';
import type { SiteDataType } from '$lib/transfer/transfer.types';

import { type SiteTargetType, toPageTarget } from './site.utils';
import type { SiteActivityType } from './site-activity';

type SiteReplacementType = {
  activity: SiteActivityType;
  former: SiteDataType;
  isPageSilent: boolean;
  // ! The cookies the browser did not write or delete.
  refused: CookieType[];
  wanted: SiteDataType;
};

export type SettledSiteType = {
  failedCookies: number;
  // ! Where a former value came back. A page that is not silent may have written it under another one.
  returned: (keyof SiteDataType)[];
};

const AWAY_FAILURES: ReadonlySet<PageFailure> = new Set([
  PageFailure.NAVIGATED,
  PageFailure.RESTRICTED,
]);

// ! Once a site holds other data: its page reloads, and what it held before is undone wherever it comes back.
export const settleSite = async (target: SiteTargetType, {
  activity: {
    hasServiceWorker,
    otherTabs,
  },
  former,
  isPageSilent,
  refused,
  wanted,
}: SiteReplacementType): Promise<SettledSiteType> => {
  const hasOtherTabs = otherTabs > 0;
  let returned: SettledSiteType['returned'] = [];

  try {
    returned = await reloadChangedPage(toPageTarget(target), former, wanted, {
      hasOtherTabs,
      isSilent: isPageSilent,
    });
  } catch (e: unknown) {
    if (!(e instanceof PageError)) {
      throw e;
    }

    // ! Closed or on another site, often its sign-in page, the tab writes nothing more in this one.
    if (!AWAY_FAILURES.has(e.failure)) {
      returned = EVERY_AREA;
    }
  }

  const {
    failed,
    hasReturned,
  } = await undoReturnedCookies(target, {
    former: former.cookies,
    isPageSilent,
    refused,
    wanted: wanted.cookies,
  });
  // ! Alone, a site may give a cookie the same value on each load: that is no return of the former session.
  const isDoubtful = !isPageSilent || hasOtherTabs || hasServiceWorker;

  return {
    failedCookies: failed,
    returned: hasReturned && isDoubtful
      ? [
          ...new Set([
            'cookies' as const,
            ...returned,
          ]),
        ]
      : returned,
  };
};
