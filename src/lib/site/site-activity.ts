import {
  type InjectionType,
  NAVIGATED_ERROR,
  PRIVILEGED_WORLD,
  runInPage,
} from '$lib/page/run-in-page';
import { countOtherTabs } from '$lib/tab/tab';

import type { SiteTargetType } from './site.utils';

// ! What else runs for a site, and can write its former session again after a change.
export type SiteActivityType = {
  hasServiceWorker: boolean;
  otherTabs: number;
};

const hasServiceWorkerInPage = async (origin: string, navigatedError: string): Promise<InjectionType<boolean>> => {
  if (location.origin !== origin) {
    return {
      error: navigatedError,
    };
  }

  try {
    return {
      // ! Missing from plain HTTP pages.
      result: 'serviceWorker' in navigator && (await navigator.serviceWorker.getRegistrations()).length > 0,
    };
  } catch (e: unknown) {
    // ! Refused to a page without storage, which has none either. In Firefox, the page may also have broken it.
    if (e instanceof Error || e instanceof DOMException) {
      return {
        result: false,
      };
    }

    throw e;
  }
};

export const readSiteActivity = async (target: SiteTargetType): Promise<SiteActivityType> => {
  const [
    hasServiceWorker,
    otherTabs,
  ] = await Promise.all([
    runInPage({
      tabId: target.tabId,
      world: PRIVILEGED_WORLD,
    }, hasServiceWorkerInPage, [
      target.site.origin,
      NAVIGATED_ERROR,
    ]),
    countOtherTabs(target),
  ]);

  return {
    hasServiceWorker,
    otherTabs,
  };
};
