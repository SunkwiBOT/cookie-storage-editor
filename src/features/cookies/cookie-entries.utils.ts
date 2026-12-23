import type { EntryType } from '$features/entries/entry.types';
import type { CookieType } from '$lib/cookies/cookie.types';
import { isKeptApart, reachesHost } from '$lib/cookies/cookie-identity.utils';
import { toCookieKey } from '$lib/cookies/cookie-key.utils';
import { type CookieLockType, toLockId } from '$lib/locks/locks';

// ! The site whose pages embed the cookie's own: the browser keeps one copy for each such site.
export const readPartition = (cookie: CookieType): string | undefined =>
  cookie.partitionKey?.topLevelSite ?? (isKeptApart(cookie) ? cookie.firstPartyDomain : undefined);

export const toCookieAddress = ({
  domain,
  path,
}: Pick<CookieType, 'domain' | 'path'>): string => `${domain}${path === '/' ? '' : path}`;

export const toCookieEntries = (
  cookies: CookieType[],
  {
    gone,
    host,
    locks,
    storeId,
  }: {
    gone: CookieType | null;
    host: string;
    locks: CookieLockType[];
    storeId: string;
  },
): EntryType[] => {
  const shown = gone
    ? [
        ...cookies,
        gone,
      ]
    : cookies;
  const namesakes = Map.groupBy(shown, ({
    name,
  }) => name);
  const statuses = new Map(locks.map(({
    id,
    status,
  }) => [
    id,
    status,
  ]));

  return shown.map((cookie) => {
    const {
      name,
      value,
    } = cookie;
    const others = namesakes.get(name) ?? [];
    const address = toCookieAddress(cookie);
    const isForeign = !reachesHost(cookie, host);
    const hasOtherAddress = others.some((other) => toCookieAddress(other) !== address);
    const partition = readPartition(cookie);
    const isPartitionShown = partition !== undefined && (
      !reachesHost({
        domain: URL.parse(partition)?.hostname ?? partition,
        hostOnly: false,
      }, host) ||
      others.some((other) => readPartition(other) !== partition)
    );
    const lock = statuses.get(toLockId(cookie, storeId));

    return {
      id: toCookieKey(cookie),
      name,
      value,
      ...(isForeign || hasOtherAddress) && {
        detail: address,
      },
      ...isPartitionShown && {
        partition,
      },
      ...cookie === gone && {
        isGone: true as const,
      },
      ...lock && {
        lock,
      },
    };
  }).toSorted((first, second) => first.name.localeCompare(second.name) || first.id.localeCompare(second.id));
};
