import { browser } from 'wxt/browser';

const describeError = (e: unknown): string => e instanceof Error ? `${e.name}: ${e.message}` : String(e);

export const logError = (action: string, e: unknown): void => {
  // eslint-disable-next-line no-console -- The extension's only log: the browser's own console.
  console.error(`[${browser.runtime.getManifest().name}] ${action} failed. ${describeError(e)}`);
};
