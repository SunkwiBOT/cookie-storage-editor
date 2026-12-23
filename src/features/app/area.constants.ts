import type { MessageKeyType } from '$i18n/translator';

export enum Area {
  CACHES = 'caches',
  COOKIES = 'cookies',
  DATABASES = 'databases',
  LOCAL_STORAGE = 'localStorage',
  SESSION_STORAGE = 'sessionStorage',
}

export const AREAS = [
  Area.COOKIES,
  Area.LOCAL_STORAGE,
  Area.SESSION_STORAGE,
  Area.DATABASES,
  Area.CACHES,
];

export const AREA_LABELS: Readonly<Record<`${Area}`, MessageKeyType>> = {
  [Area.CACHES]: 'area.cache',
  [Area.COOKIES]: 'area.cookies',
  [Area.DATABASES]: 'area.indexedDb',
  [Area.LOCAL_STORAGE]: 'area.local',
  [Area.SESSION_STORAGE]: 'area.session',
};

export const TAB_LABELS: Readonly<Record<Area, MessageKeyType>> = {
  [Area.CACHES]: 'tab.cache',
  [Area.COOKIES]: 'tab.cookies',
  [Area.DATABASES]: 'tab.indexedDb',
  [Area.LOCAL_STORAGE]: 'tab.local',
  [Area.SESSION_STORAGE]: 'tab.session',
};
