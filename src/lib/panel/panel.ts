import { type Browser, browser } from 'wxt/browser';

export const POPUP_PAGE = 'popup.html';

type FirefoxBrowserType = typeof browser & {
  sidebarAction?: {
    open: () => Promise<void>;
  };
};

export const isPanelAvailable = (): boolean => import.meta.env.FIREFOX
  ? (browser as FirefoxBrowserType).sidebarAction !== undefined
  : (browser as Partial<Pick<typeof Browser, 'sidePanel'>>).sidePanel !== undefined;

// ! Straight from a click: both browsers refuse it after anything awaited.
export const openPanel = (windowId: number): Promise<void> => import.meta.env.FIREFOX
  ? (browser as FirefoxBrowserType).sidebarAction?.open() ?? Promise.resolve()
  : browser.sidePanel.open({
      windowId,
    });
