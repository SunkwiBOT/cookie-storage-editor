import { browser } from 'wxt/browser';
import { defineBackground } from 'wxt/utils/define-background';

import { listenToEngineCalls } from '$lib/engine/engine-relay';
import { catchUpLocks, handleCookieChange } from '$lib/locks/locks';
import { logError } from '$lib/log.utils';
import { openPanel, POPUP_PAGE } from '$lib/panel/panel';
import { sweepProfiles } from '$lib/profiles/profiles';
import { finishRestoration } from '$lib/profiles/restore-profile';
import { OpenSetting, settingsItem } from '$lib/settings/settings';
import { closeStorageToPages } from '$lib/storage/close-storage';
import { handleAlarm, handleClosedTab } from '$lib/transfer/pending-import';

// ! `action.onClicked` only fires while the icon has no popup.
const applyOpenSetting = async (open: OpenSetting): Promise<void> => {
  await browser.action.setPopup({
    popup: open === OpenSetting.PANEL ? '' : POPUP_PAGE,
  });
};

const restoreOpenSetting = async (): Promise<void> => {
  const {
    open,
  } = await settingsItem.getValue();

  await applyOpenSetting(open);
};

const runQuietly = async (name: string, action: () => Promise<void>): Promise<void> => {
  try {
    await action();
  } catch (e: unknown) {
    logError(name, e);
  }
};

// ! Set before anything is awaited: the event that wakes this script is lost if no listener is there yet.
export default defineBackground(() => {
  listenToEngineCalls();
  browser.cookies.onChanged.addListener(handleCookieChange);
  browser.alarms.onAlarm.addListener((alarm) => {
    void runQuietly('Forgetting an old import', () => handleAlarm(alarm));
  });
  browser.tabs.onRemoved.addListener((tabId) => {
    void runQuietly('Forgetting the import of a closed tab', () => handleClosedTab(tabId));
  });

  browser.action.onClicked.addListener(({
    windowId,
  }) => {
    openPanel(windowId).catch((e: unknown) => {
      logError('Opening the side panel', e);
    });
  });

  settingsItem.watch(({
    open,
  }) => {
    void applyOpenSetting(open);
  });

  // ! Reads every profile: too much for each event that wakes this script.
  const cleanStorage = (): void => {
    void runQuietly('Cleaning the profiles', sweepProfiles);
    void runQuietly('Catching up with the locked cookies', catchUpLocks);
  };

  browser.runtime.onStartup.addListener(cleanStorage);
  browser.runtime.onInstalled.addListener(cleanStorage);

  void runQuietly('Applying the icon setting', restoreOpenSetting);
  void runQuietly('Finishing a profile restoration', finishRestoration);
  void runQuietly('Closing the storage to injected scripts', closeStorageToPages);
});
