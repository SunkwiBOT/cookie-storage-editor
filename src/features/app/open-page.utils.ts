import { browser } from 'wxt/browser';

import { POPUP_PAGE } from '$lib/panel/panel';

import { Surface } from './app.context';
import { SitePage } from './site-page.constants';

// ! A Firefox popup outlives neither its file picker nor the browser's permission question: a tab does.
export const isClosedByBrowser = (surface: Surface): boolean => import.meta.env.FIREFOX && surface === Surface.POPUP;

export const openPage = (tabId: number, page: SitePage): void => {
  window.open(browser.runtime.getURL(`/${POPUP_PAGE}?tabId=${String(tabId)}&view=${page}`));
};

// ! Nothing is kept for a private window to pick up once the popup closes: there, the import runs in a tab.
export const openImport = (isPrivate: boolean, surface: Surface, tabId: number, show: () => void): void => {
  if (isPrivate && isClosedByBrowser(surface)) {
    openPage(tabId, SitePage.IMPORT);
    window.close();
  } else {
    show();
  }
};
