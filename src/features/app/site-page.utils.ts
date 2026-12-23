import { SitePage } from './site-page.constants';

export const readSitePage = (value: string | null): SitePage =>
  Object.values(SitePage).find((page) => page === value) ?? SitePage.BROWSE;
