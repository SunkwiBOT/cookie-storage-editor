import { type Browser, browser } from 'wxt/browser';

import { PageError, PageFailure } from '$lib/page/run-in-page';
import {
  readSite,
  type SiteTargetType,
  type SiteType,
  toOriginPatterns,
} from '$lib/site/site.utils';

export type TabTargetType = {
  isAddressHidden: boolean;
  isPrivate: boolean;
  site: SiteType | null;
  // ! A private window and each Firefox container have their own.
  storeId: string;
  tabId: number;
};

type FirefoxTabType = Browser.tabs.Tab & {
  cookieStoreId?: string;
};

const readStoreId = async (tabId: number, tab: FirefoxTabType): Promise<string | undefined> => {
  if (tab.cookieStoreId !== undefined) {
    return tab.cookieStoreId;
  }

  const stores = await browser.cookies.getAllCookieStores();

  return (stores.find(({
    tabIds,
  }) => tabIds.includes(tabId)) ?? stores[0])?.id;
};

export const hasOpenTab = async (storeId: string): Promise<boolean> =>
  (await browser.cookies.getAllCookieStores()).some(({
    id,
    tabIds,
  }) => id === storeId && tabIds.length > 0);

export const readTab = async (tabId: number | null): Promise<TabTargetType | null> => {
  const tab = tabId === null
    ? (await browser.tabs.query({
        active: true,
        currentWindow: true,
      }))[0]
    : await browser.tabs.get(tabId);

  if (tab?.id === undefined) {
    return null;
  }

  const storeId = await readStoreId(tab.id, tab);

  return storeId === undefined
    ? null
    : {
        isAddressHidden: tab.url === undefined,
        isPrivate: tab.incognito,
        site: readSite(tab.url),
        storeId,
        tabId: tab.id,
      };
};

// ! `true` too for a tab closed since: nothing of a private window may be kept by mistake.
export const isPrivateTab = async (tabId: number): Promise<boolean> => (await readTab(tabId))?.isPrivate !== false;

export const isPrivateStore = async (storeId: string): Promise<boolean> => {
  const store = (await browser.cookies.getAllCookieStores()).find(({
    id,
  }) => id === storeId);
  const tabId = store?.tabIds[0];

  return tabId === undefined || isPrivateTab(tabId);
};

// ! Of a site without access, the browser names no tab. An unloaded tab runs nothing.
export const countOtherTabs = async ({
  site,
  storeId,
  tabId,
}: SiteTargetType): Promise<number> => {
  const [
    stores,
    tabs,
  ] = await Promise.all([
    browser.cookies.getAllCookieStores(),
    browser.tabs.query({
      discarded: false,
      url: toOriginPatterns(site),
    }),
  ]);
  const ofStore = new Set(stores.find(({
    id,
  }) => id === storeId)?.tabIds);

  return tabs.filter(({
    id,
  }) => id !== undefined && id !== tabId && ofStore.has(id)).length;
};

// ! `false` too for a tab closed since, which `tabs.get` would refuse.
export const isTabLoading = async (tabId: number): Promise<boolean> => (await browser.tabs.query({
  status: 'loading',
})).some(({
  id,
}) => id === tabId);

export const reloadTab = async (tabId: number): Promise<void> => {
  try {
    await browser.tabs.reload(tabId);
  } catch (e: unknown) {
    throw new PageError(PageFailure.NAVIGATED, {
      cause: e,
    });
  }
};
