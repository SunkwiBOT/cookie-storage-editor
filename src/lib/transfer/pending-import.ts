import { type Browser, browser } from 'wxt/browser';
import { storage } from 'wxt/utils/storage';

import { isPrivateTab, type TabTargetType } from '$lib/tab/tab';

import type { ImportReportType, ImportTargetType } from './apply-import';

export type PendingImportType = {
  // ! Kept a moment ago: it may go on without another click.
  isFresh: boolean;
  report: ImportReportType;
  target: ImportTargetType;
};

type KeptImportType = Omit<PendingImportType, 'isFresh'> & {
  keptAt: number;
};

// ! In memory only: these are sign-in cookies. As JSON: Chrome's storage replaces text that is not valid Unicode.
const pendingItem = storage.defineItem<string | null>('session:pending-import', {
  fallback: null,
});

const FRESH_MS = 60_000;
const LIFETIME_MINUTES = 5;
const LIFETIME_MS = LIFETIME_MINUTES * 60_000;
const EXPIRY_ALARM = 'pending-import';
const PENDING_CHANGE = 'pending-import';

const read = async (): Promise<KeptImportType | null> => {
  const kept = await pendingItem.getValue();

  return kept === null ? null : JSON.parse(kept) as KeptImportType;
};

export const dropPendingImport = async (): Promise<void> => {
  await pendingItem.removeValue();
  await browser.alarms.clear(EXPIRY_ALARM);
};

export const keepPendingImport = async ({
  report,
  target,
}: Pick<PendingImportType, 'report' | 'target'>): Promise<void> => {
  // ! Nothing of a private window is kept, even in memory.
  if (await isPrivateTab(target.tabId)) {
    return;
  }

  await browser.alarms.create(EXPIRY_ALARM, {
    delayInMinutes: LIFETIME_MINUTES,
  });
  await pendingItem.setValue(JSON.stringify({
    keptAt: Date.now(),
    report,
    target,
  } satisfies KeptImportType));
};

// ! Forgotten before it runs: an import is given only once.
export const takePendingImport = ({
  site,
  storeId,
  tabId,
}: TabTargetType): Promise<PendingImportType | null> => navigator.locks.request(PENDING_CHANGE, async () => {
  const kept = await read();

  if (!kept) {
    return null;
  }

  const {
    keptAt,
    report,
    target,
  } = kept;
  const age = Date.now() - keptAt;
  const isForTab = target.tabId === tabId && target.storeId === storeId &&
    (target.site === null || target.site.origin === site?.origin);

  if (!isForTab && age < LIFETIME_MS) {
    return null;
  }

  await dropPendingImport();

  return isForTab && age < LIFETIME_MS
    ? {
        isFresh: age < FRESH_MS,
        report,
        target,
      }
    : null;
});

export const handleAlarm = async ({
  name,
}: Browser.alarms.Alarm): Promise<void> => {
  if (name === EXPIRY_ALARM) {
    await dropPendingImport();
  }
};

export const handleClosedTab = async (tabId: number): Promise<void> => {
  if ((await read())?.target.tabId === tabId) {
    await dropPendingImport();
  }
};
