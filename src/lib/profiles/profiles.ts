import { browser } from 'wxt/browser';
import { storage } from 'wxt/utils/storage';

import { completeCookie } from '$lib/cookies/cookies';
import { belongsToSite } from '$lib/cookies/site-cookies.utils';
import { PageError, PageFailure } from '$lib/page/run-in-page';
import type { SiteTargetType } from '$lib/site/site.utils';
import { readSiteData, requireCookieAccess } from '$lib/site/site-data';
import { isPrivateTab } from '$lib/tab/tab';
import { formatSiteFile } from '$lib/transfer/format-export.utils';
import type { SiteDataType } from '$lib/transfer/transfer.types';
import { seal, unseal } from '$lib/vault/vault';

export type ProfileType = {
  cookies: number;
  id: string;
  items: number;
  name: string;
  origin: string;
  savedAt: number;
  // ! When the site was last in this state; absent for a profile only imported.
  usedAt?: number;
};

export const profilesItem = storage.defineItem<ProfileType[]>('local:profiles', {
  fallback: [],
});

const DATA_KEY_PREFIX = 'profile:';

const toDataKey = (id: string): string => `${DATA_KEY_PREFIX}${id}`;

const dataItemOf = (id: string) => storage.defineItem<string | null>(`local:${toDataKey(id)}`, {
  fallback: null,
});

const readSealedData = async (id: string): Promise<string> => {
  const sealed = await dataItemOf(id).getValue();

  if (sealed === null) {
    throw new Error('This profile no longer exists.');
  }

  return sealed;
};

// ! With its site: listed under another one since, a profile opens nothing there.
const toOwner = (id: string, origin: string): string => JSON.stringify([
  toDataKey(id),
  origin,
]);

const writeProfileData = async (id: string, origin: string, data: SiteDataType): Promise<void> => {
  await dataItemOf(id).setValue(await seal(data, toOwner(id, origin)));
};

const PROFILES_CHANGE = 'profiles';

const changeProfiles = async (change: () => Promise<void>): Promise<void> => {
  await navigator.locks.request(PROFILES_CHANGE, change);
};

// ! A profile is written to disk, where nothing of a private window may go.
const refusePrivateTab = async (tabId: number): Promise<void> => {
  if (await isPrivateTab(tabId)) {
    throw new PageError(PageFailure.RESTRICTED);
  }
};

export const readProfileData = async (id: string, origin: string): Promise<SiteDataType> =>
  await unseal(await readSealedData(id), toOwner(id, origin)) as SiteDataType;

const countContent = ({
  cookies,
  localStorage,
  sessionStorage,
}: SiteDataType): Pick<ProfileType, 'cookies' | 'items'> => ({
  cookies: cookies.length,
  items: localStorage.length + sessionStorage.length,
});

const addProfile = async (name: string, origin: string, data: SiteDataType, isCurrent: boolean): Promise<void> => {
  const id = crypto.randomUUID();
  const now = Date.now();

  await changeProfiles(async () => {
    await writeProfileData(id, origin, data);
    await profilesItem.setValue([
      {
        ...countContent(data),
        id,
        name,
        origin,
        savedAt: now,
        ...isCurrent && {
          usedAt: now,
        },
      },
      ...await profilesItem.getValue(),
    ]);
  });
};

export const saveProfile = async (name: string, target: SiteTargetType): Promise<void> => {
  await refusePrivateTab(target.tabId);
  await requireCookieAccess(target.site);

  await addProfile(name, target.site.origin, await readSiteData(target), true);
};

export const importProfile = async (name: string, {
  site,
  tabId,
}: SiteTargetType, data: SiteDataType): Promise<void> => {
  await refusePrivateTab(tabId);

  const cookies = await Promise.all(data.cookies.map(completeCookie));

  await addProfile(name, site.origin, {
    ...data,
    // ! Checked once complete: without its first party, which some browsers ignore, a cookie may be another site's.
    cookies: cookies.filter((cookie) => belongsToSite(cookie, site)),
  }, false);
};

const editProfile = async (id: string, change: Partial<ProfileType>): Promise<void> => {
  await profilesItem.setValue((await profilesItem.getValue()).map((profile) => profile.id === id
    ? {
        ...profile,
        ...change,
      }
    : profile));
};

export const updateProfile = async (id: string, target: SiteTargetType): Promise<void> => {
  await refusePrivateTab(target.tabId);
  await requireCookieAccess(target.site);

  const data = await readSiteData(target);

  await changeProfiles(async () => {
    await readSealedData(id);
    await writeProfileData(id, target.site.origin, data);

    const now = Date.now();

    await editProfile(id, {
      ...countContent(data),
      savedAt: now,
      usedAt: now,
    });
  });
};

export const renameProfile = (id: string, name: string): Promise<void> => changeProfiles(() => editProfile(id, {
  name,
}));

export const markProfileUsed = (id: string): Promise<void> => changeProfiles(() => editProfile(id, {
  usedAt: Date.now(),
}));

export const readProfileFile = async (id: string): Promise<string> => {
  const profile = (await profilesItem.getValue()).find((candidate) => candidate.id === id);

  if (!profile) {
    throw new Error('This profile no longer exists.');
  }

  return formatSiteFile(profile.origin, await readProfileData(id, profile.origin), profile.name);
};

export const deleteProfile = (id: string): Promise<void> => changeProfiles(async () => {
  await dataItemOf(id).removeValue();
  await profilesItem.setValue((await profilesItem.getValue()).filter((profile) => profile.id !== id));
});

// ! A saving or a deletion cut short leaves a content that nothing lists.
export const sweepProfiles = (): Promise<void> => changeProfiles(async () => {
  const listed = new Set((await profilesItem.getValue()).map(({
    id,
  }) => toDataKey(id)));
  const keys = Object.keys(await browser.storage.local.get());

  await browser.storage.local.remove(keys.filter((key) => key.startsWith(DATA_KEY_PREFIX) && !listed.has(key)));
});
