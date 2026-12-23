import { storage } from 'wxt/utils/storage';

import type { CookieType } from '$lib/cookies/cookie.types';
import { forEachCookie } from '$lib/cookies/cookie-changes';
import { toCookieKey } from '$lib/cookies/cookie-key.utils';
import { isExpired } from '$lib/cookies/cookie-validation.utils';
import { deleteCookie, saveCookie } from '$lib/cookies/cookies';
import { listSiteCookies } from '$lib/cookies/site-cookies';
import { locksItem, toLockTest } from '$lib/locks/locks';
import { silencePage } from '$lib/page/reload-page';
import { type SettledSiteType, settleSite } from '$lib/site/settle-site';
import {
  type CookieSiteType,
  type SiteTargetType,
  toPageTarget,
} from '$lib/site/site.utils';
import { readSiteActivity } from '$lib/site/site-activity';
import { readSiteData, requireCookieAccess } from '$lib/site/site-data';
import { changeAreas, readStorages } from '$lib/storage/page-storage';
import {
  hasOpenTab,
  isPrivateTab,
  reloadTab,
} from '$lib/tab/tab';

import { markProfileUsed, readProfileData } from './profiles';

type RestoredCookiesType = {
  expired: number;
  // ! Kept as they are, unlike in the profile: the former session may go on through them.
  locked: number;
  refused: CookieType[];
};

const toValues = (cookies: CookieType[]): Map<string, string> => new Map(cookies.map((cookie) => [
  toCookieKey(cookie),
  cookie.value,
]));

// ! The profile's cookies are written before the others are deleted: a stop halfway loses none.
const restoreCookies = async (cookies: CookieType[], {
  site,
  storeId,
}: CookieSiteType): Promise<RestoredCookiesType> => {
  const isKept = toLockTest(await locksItem.getValue(), storeId);
  const unlocked = cookies.filter((cookie) => !isKept(cookie));
  const valid = unlocked.filter((cookie) => !isExpired(cookie));
  const listCurrent = () => listSiteCookies({
    site,
    storeId,
  });
  const write = (written: CookieType[]) => forEachCookie(written, (cookie) => saveCookie(cookie, {
    overwrite: true,
    storeId,
  }));

  await write(valid);

  const wanted = new Set(valid.map(toCookieKey));
  const extra = (await listCurrent()).filter((cookie) => !wanted.has(toCookieKey(cookie)) && !isKept(cookie));
  const kept = await forEachCookie(extra, (cookie) => deleteCookie(cookie, storeId));
  // ! Before the deletions, the site may have held more cookies than the browser allows, and lost some just written.
  const listed = await listCurrent();
  const current = toValues(listed);
  const wantedValues = toValues(cookies);
  const failures = await write(valid.filter((cookie) => current.get(toCookieKey(cookie)) !== cookie.value));
  const locked = new Map([
    ...listed,
    ...cookies,
  ].filter(isKept).map((cookie) => [
    toCookieKey(cookie),
    cookie,
  ]));

  return {
    expired: unlocked.length - valid.length,
    locked: [
      ...locked.keys(),
    ].filter((key) => current.get(key) !== wantedValues.get(key)).length,
    refused: [
      ...kept,
      ...failures,
    ].map(({
      cookie,
    }) => cookie),
  };
};

type RestorationType = CookieSiteType & {
  id: string;
};

const privateJournal = storage.defineItem<RestorationType | null>('session:profile-restoration', {
  fallback: null,
});
const diskJournal = storage.defineItem<RestorationType | null>('local:profile-restoration', {
  fallback: null,
});
const RESTORATION_LOCK = 'profile-restoration';

type RestoredProfileType = Omit<RestoredCookiesType, 'refused'> & Pick<SettledSiteType, 'returned'> & {
  failed: number;
  otherTabs: number;
};

// ! The storage goes first, both areas or neither: a refusal stops before any cookie is touched.
export const restoreProfile = async (id: string, target: SiteTargetType): Promise<RestoredProfileType> => {
  const {
    site,
    storeId,
    tabId,
  } = target;
  const page = toPageTarget(target);

  await requireCookieAccess(site);

  const isPrivate = await isPrivateTab(tabId);
  // ! Of a private window, nothing is written to disk.
  const journal = isPrivate ? privateJournal : diskJournal;
  const wanted = await readProfileData(id, site.origin);

  // ! A page that does not answer would keep the lock, and every other site waiting. A blocked one stays untouched.
  const [
    activity,
  ] = await Promise.all([
    readSiteActivity(target),
    readStorages(page),
  ]);

  return navigator.locks.request(RESTORATION_LOCK, async () => {
    const isPageSilent = await silencePage(page);

    try {
      const former = await readSiteData(target);

      await journal.setValue({
        id,
        site,
        storeId,
      });
      await changeAreas(page, {
        localStorage: {
          replace: true,
          set: wanted.localStorage,
        },
        sessionStorage: {
          replace: true,
          set: wanted.sessionStorage,
        },
      });

      const {
        expired,
        locked,
        refused,
      } = await restoreCookies(wanted.cookies, target);
      const {
        failedCookies,
        returned,
      } = await settleSite(target, {
        activity,
        former,
        isPageSilent,
        refused,
        wanted,
      });

      if (!isPrivate && failedCookies === 0 && locked === 0 && returned.length === 0) {
        await markProfileUsed(id);
      }

      return {
        expired,
        failed: failedCookies,
        locked,
        otherTabs: activity.otherTabs,
        returned,
      };
    } catch (e: unknown) {
      // ! Silenced, the page is blank.
      await reloadTab(tabId);

      throw e;
    } finally {
      // ! Whatever happened: applied later, it would undo what the user does from now on.
      await journal.removeValue();
    }
  });
};

const finish = async (journal: typeof diskJournal): Promise<void> => {
  const restoration = await journal.getValue();

  if (!restoration) {
    return;
  }

  try {
    const {
      cookies,
    } = await readProfileData(restoration.id, restoration.site.origin);

    await restoreCookies(cookies, restoration);
  } finally {
    await journal.removeValue();
  }
};

// ! The browser may have stopped the background or closed halfway.
export const finishRestoration = async (): Promise<void> => {
  await navigator.locks.request(RESTORATION_LOCK, async () => {
    const ofPrivate = await privateJournal.getValue();

    // ! Once the private window is closed, its cookies would wait for the next one.
    if (ofPrivate && !await hasOpenTab(ofPrivate.storeId)) {
      await privateJournal.removeValue();
    }

    await finish(privateJournal);
    await finish(diskJournal);
  });
};
