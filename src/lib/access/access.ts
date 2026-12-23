import { browser } from 'wxt/browser';

export const ALL_SITES_PATTERN = '*://*/*';

export const hasAccess = (origins: string[]): Promise<boolean> => browser.permissions.contains({
  origins,
});

// ! The first call of a click handler: both browsers refuse the prompt after anything awaited.
export const requestAccess = (origins: string[]): Promise<boolean> => browser.permissions.request({
  origins,
});

export const listGrantedOrigins = async (): Promise<string[]> => {
  const {
    origins,
  } = await browser.permissions.getAll();

  return (origins ?? []).toSorted();
};

export const revokeAccess = (origin: string): Promise<boolean> => browser.permissions.remove({
  origins: [
    origin,
  ],
});
