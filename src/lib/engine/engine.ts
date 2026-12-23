import {
  hasAccess,
  listGrantedOrigins,
  revokeAccess,
} from '$lib/access/access';
import {
  clearCookies,
  deleteUserCookie,
  saveUserCookie,
} from '$lib/cookies/cookie-changes';
import { listStoreCookies } from '$lib/cookies/cookies';
import { listSiteCookies } from '$lib/cookies/site-cookies';
import {
  deleteRecords,
  listCollections,
  readRecord,
  readRecords,
} from '$lib/databases/page-databases';
import {
  lockCookie,
  resumeLock,
  unlockCookie,
} from '$lib/locks/locks';
import {
  deleteProfile,
  importProfile,
  readProfileFile,
  renameProfile,
  saveProfile,
  updateProfile,
} from '$lib/profiles/profiles';
import { restoreProfile } from '$lib/profiles/restore-profile';
import { clearSite, countSiteContent } from '$lib/site/clear-site';
import { readSiteActivity } from '$lib/site/site-activity';
import {
  changeItems,
  readItems,
  saveItem,
} from '$lib/storage/page-storage';
import { readTab, reloadTab } from '$lib/tab/tab';
import { applyImport } from '$lib/transfer/apply-import';
import {
  dropPendingImport,
  keepPendingImport,
  takePendingImport,
} from '$lib/transfer/pending-import';

export const ENGINE = {
  applyImport,
  changeItems,
  clearCookies,
  clearSite,
  countSiteContent,
  deleteProfile,
  deleteRecords,
  deleteUserCookie,
  dropPendingImport,
  hasAccess,
  importProfile,
  keepPendingImport,
  listCollections,
  listGrantedOrigins,
  listSiteCookies,
  listStoreCookies,
  lockCookie,
  readItems,
  readProfileFile,
  readRecord,
  readRecords,
  readSiteActivity,
  readTab,
  reloadTab,
  renameProfile,
  restoreProfile,
  resumeLock,
  revokeAccess,
  saveItem,
  saveProfile,
  saveUserCookie,
  takePendingImport,
  unlockCookie,
  updateProfile,
};

export type EngineType = typeof ENGINE;
