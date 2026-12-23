import { useQueryClient } from '@tanstack/react-query';
import { useEffect } from 'react';
import { type Browser, browser } from 'wxt/browser';

import useHandler from '$hooks/useHandler';

import { QueryKey } from '../query-keys.constants';

const COOKIE_BURST_MS = 100;
const PAGE_KEYS = [
  QueryKey.TAB,
  QueryKey.COOKIES,
  QueryKey.ITEMS,
  QueryKey.COLLECTIONS,
  QueryKey.RECORDS,
];

const useBrowserEvents = (tabIds: (number | undefined)[]): void => {
  const client = useQueryClient();

  const refresh = useHandler((keys: QueryKey[]) => {
    for (const key of keys) {
      void client.invalidateQueries({
        queryKey: [
          key,
        ],
      });
    }
  });

  const refreshTab = useHandler((tabId: number) => {
    if (tabIds.includes(tabId)) {
      refresh(PAGE_KEYS);
    }
  });

  useEffect(() => {
    let timer: ReturnType<typeof setTimeout> | undefined;

    // ! Pages write cookies in bursts: one reading answers them all, and a burst without end must not delay it.
    const onCookie = (): void => {
      timer ??= setTimeout(() => {
        timer = undefined;
        refresh([
          QueryKey.COOKIES,
          QueryKey.STORE_COOKIES,
        ]);
      }, COOKIE_BURST_MS);
    };

    const onActivated = (): void => {
      refresh(PAGE_KEYS);
    };

    const onUpdated = (tabId: number, {
      status,
      url,
    }: Browser.tabs.OnUpdatedInfo): void => {
      if (status === 'complete' || url !== undefined) {
        refreshTab(tabId);
      }
    };

    const onPermission = (): void => {
      void client.invalidateQueries();
    };

    browser.cookies.onChanged.addListener(onCookie);
    browser.tabs.onActivated.addListener(onActivated);
    browser.tabs.onUpdated.addListener(onUpdated);
    browser.tabs.onRemoved.addListener(refreshTab);
    browser.permissions.onAdded.addListener(onPermission);
    browser.permissions.onRemoved.addListener(onPermission);

    return () => {
      clearTimeout(timer);
      browser.cookies.onChanged.removeListener(onCookie);
      browser.tabs.onActivated.removeListener(onActivated);
      browser.tabs.onUpdated.removeListener(onUpdated);
      browser.tabs.onRemoved.removeListener(refreshTab);
      browser.permissions.onAdded.removeListener(onPermission);
      browser.permissions.onRemoved.removeListener(onPermission);
    };
  }, [
    client,
    refresh,
    refreshTab,
  ]);
};

export default useBrowserEvents;
