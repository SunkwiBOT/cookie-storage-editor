import { browser } from 'wxt/browser';

// ! Missing from Firefox and from Chrome before 140: there, a script injected in a page can read the storage.
export const closeStorageToPages = async (): Promise<void> => {
  const {
    local,
  } = browser.storage;

  if ('setAccessLevel' in local) {
    await local.setAccessLevel({
      accessLevel: 'TRUSTED_CONTEXTS',
    });
  }
};
