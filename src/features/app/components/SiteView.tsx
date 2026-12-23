import {
  type ReactNode,
  useDeferredValue,
  useEffect,
  useMemo,
  useState,
} from 'react';

import Button, { ButtonVariant } from '$components/common/Button';
import ErrorText from '$components/common/ErrorText';
import CollectionBrowser from '$features/collections/components/CollectionBrowser';
import CookieBrowser from '$features/cookies/components/CookieBrowser';
import type { EntryType } from '$features/entries/entry.types';
import { matchesQuery } from '$features/entries/entry.utils';
import ItemBrowser from '$features/items/components/ItemBrowser';
import ProfileImportView from '$features/profiles/components/ProfileImportView';
import ProfilesView from '$features/profiles/components/ProfilesView';
import ExportView from '$features/transfer/components/ExportView';
import ImportView from '$features/transfer/components/ImportView';
import type { DataAreaType, ReadDataType } from '$features/transfer/export.utils';
import { readFailure } from '$hooks/useReport';
import { useTranslator } from '$i18n/translator';
import type { CookieType } from '$lib/cookies/cookie.types';
import { CollectionKind, type CollectionType } from '$lib/databases/collection.types';
import {
  PageError,
  PageFailure,
  toKeptError,
} from '$lib/page/run-in-page';
import { type SiteTargetType, toOriginPatterns } from '$lib/site/site.utils';
import { StorageArea } from '$lib/storage/page-storage';
import type { PendingImportType } from '$lib/transfer/pending-import';
import {
  type ExportFormatType,
  type StorageItemType,
  TransferFormat,
} from '$lib/transfer/transfer.types';

import { useApp } from '../app.context';
import {
  Area,
  AREA_LABELS,
  AREAS,
} from '../area.constants';
import useSiteClearing from '../hooks/useSiteClearing';
import {
  type ReadType,
  useCollections,
  useCookieAccess,
  useSiteCookies,
  useStorageItems,
} from '../hooks/useSiteQueries';
import { useLeaveGuard } from '../leave-guard.context';
import { openImport } from '../open-page.utils';
import { SitePage } from '../site-page.constants';
import AccessRequest from './AccessRequest';
import AreaTabs, { AREA_PANEL_ID, toTabId } from './AreaTabs';
import SiteHeader from './SiteHeader';

const FORMATS: readonly ExportFormatType[] = [
  TransferFormat.JSON,
  TransferFormat.NETSCAPE,
  TransferFormat.HEADER,
  TransferFormat.STORAGE_STATE,
];
const DATA_AREAS: readonly DataAreaType[] = [
  Area.COOKIES,
  Area.LOCAL_STORAGE,
  Area.SESSION_STORAGE,
];
const toDataArea = (area: Area): DataAreaType | undefined => DATA_AREAS.find((option) => option === area);

// ! A row without a name stands for every database, when the page keeps them from being listed.
const countDatabases = (collections: CollectionType[]): number | undefined => {
  const names = new Set(collections.map(({
    database,
  }) => database));

  return names.has(undefined) ? undefined : names.size;
};

type NamedType = Pick<EntryType, 'name' | 'value'>;

const toNamedCookie = (cookie: CookieType): NamedType => cookie;
const toNamedItem = ({
  key,
  value,
}: StorageItemType): NamedType => ({
  name: key,
  value,
});

const useMatchCount = <Item,>(
  items: Item[] | undefined,
  query: string,
  toNamed: (item: Item) => NamedType,
): number | undefined =>
  useMemo(() => items?.filter((item) => matchesQuery(toNamed(item), query)).length, [
    items,
    query,
    toNamed,
  ]);

type SiteViewPropsType = {
  initialPage: SitePage;
  isKept: boolean;
  isPrivate: boolean;
  onAllSites: () => void;
  onOpened: () => void;
  onTaken: () => void;
  pendingImport: PendingImportType | null;
  target: SiteTargetType;
};

const SiteView = ({
  initialPage,
  isKept,
  isPrivate,
  onAllSites,
  onOpened,
  onTaken,
  pendingImport,
  target,
}: SiteViewPropsType) => {
  const {
    surface,
  } = useApp();
  const {
    rich,
    text,
  } = useTranslator();
  const {
    leave,
  } = useLeaveGuard();
  const [
    area,
    setArea,
  ] = useState(Area.COOKIES);
  const [
    page,
    setPage,
  ] = useState(pendingImport ? SitePage.IMPORT : initialPage);
  const [
    query,
    setQuery,
  ] = useState('');
  const {
    site,
    storeId,
    tabId,
  } = target;
  const access = useCookieAccess(target);
  const cookies = useSiteCookies(target, access.data === true);
  const local = useStorageItems(target, StorageArea.LOCAL);
  const session = useStorageItems(target, StorageArea.SESSION);
  const databases = useCollections(target, CollectionKind.INDEXED_DB);
  const caches = useCollections(target, CollectionKind.CACHE);

  const deferredQuery = useDeferredValue(query);
  const cookieCount = useMatchCount(cookies.data, deferredQuery, toNamedCookie);
  const localCount = useMatchCount(local.data, deferredQuery, toNamedItem);
  const sessionCount = useMatchCount(session.data, deferredQuery, toNamedItem);

  const askClearing = useSiteClearing(target);

  useEffect(onOpened, [
    onOpened,
  ]);

  const browse = (): void => {
    setPage(SitePage.BROWSE);
  };

  if (page === SitePage.PROFILES) {
    return (
      <ProfilesView
        hasDatabases={(databases.data?.length ?? 0) > 0}
        isAllowed={access.data !== false}
        isPrivate={isPrivate}
        onBack={browse}
        onImport={() => {
          setPage(SitePage.PROFILE_IMPORT);
        }}
        target={target}
      />
    );
  }

  if (page === SitePage.PROFILE_IMPORT) {
    return (
      <ProfileImportView
        onBack={() => {
          setPage(SitePage.PROFILES);
        }}
        target={target}
      />
    );
  }

  if (page === SitePage.IMPORT) {
    return (
      <ImportView
        area={area === Area.SESSION_STORAGE ? StorageArea.SESSION : StorageArea.LOCAL}
        onBack={browse}
        onTaken={onTaken}
        pending={pendingImport}
        site={site}
        storeId={storeId}
        tabId={tabId}
      />
    );
  }

  const data: ReadDataType = {
    cookies: access.data === true ? cookies.data : undefined,
    localStorage: local.data,
    sessionStorage: session.data,
  };

  if (page === SitePage.EXPORT) {
    const current = toDataArea(area);

    return (
      <ExportView
        areas={DATA_AREAS}
        data={data}
        formats={FORMATS}
        found={query === ''
          ? undefined
          : {
              cookies: data.cookies?.filter((cookie) => matchesQuery(cookie, query)),
              localStorage: data.localStorage?.filter((item) => matchesQuery(toNamedItem(item), query)),
              sessionStorage: data.sessionStorage?.filter((item) => matchesQuery(toNamedItem(item), query)),
            }}
        hasFailed={{
          cookies: cookies.error !== null,
          localStorage: local.error !== null,
          sessionStorage: session.error !== null,
        }}
        initialAreas={current
          ? [
              current,
            ]
          : []}
        isDenied={access.data === false}
        name={site.host}
        onBack={browse}
        origin={site.origin}
      />
    );
  }

  const counts: Partial<Record<Area, number>> = {
    [Area.CACHES]: caches.data?.length,
    [Area.COOKIES]: cookieCount,
    [Area.DATABASES]: databases.data && countDatabases(databases.data),
    [Area.LOCAL_STORAGE]: localCount,
    [Area.SESSION_STORAGE]: sessionCount,
  };

  const select = (next: Area): void => {
    if (next !== area) {
      leave(() => {
        setArea(next);
      });
    }
  };

  const elsewhere = (
    <>
      {AREAS.filter((other) => other !== area && toDataArea(other) && (counts[other] ?? 0) > 0).map((other) => (
        <Button
          key={other}
          onClick={() => {
            select(other);
          }}
          variant={ButtonVariant.OUTLINE}
        >
          <span>
            {rich('search.elsewhere', {
              area: text(AREA_LABELS[other]),
              count: counts[other] ?? 0,
            })}
          </span>
        </Button>
      ))}
      <Button
        onClick={() => {
          setQuery('');
        }}
        variant={ButtonVariant.OUTLINE}
      >
        {text('search.clear')}
      </Button>
    </>
  );
  const actions = {
    elsewhere,
    onExport: () => {
      leave(() => {
        setPage(SitePage.EXPORT);
      });
    },
    onImport: () => {
      leave(() => {
        openImport(isPrivate, surface, tabId, () => {
          setPage(SitePage.IMPORT);
        });
      });
    },
    onSearch: setQuery,
    query,
  };
  const siteOrigins = toOriginPatterns(site);

  const renderFailure = (error: unknown): ReactNode =>
    !isKept && error instanceof PageError && error.failure === PageFailure.RESTRICTED && access.data === false
      ? <AccessRequest siteOrigins={siteOrigins} text={text('access.unknown.text')} title={text('access.unknown.title')} />
      : <div className="p-3.5"><ErrorText>{text(readFailure(isKept ? toKeptError(error) : error))}</ErrorText></div>;

  // ! What was read stays under the failure of a later reading: it may be being edited.
  const renderRead = <Data,>({
    data: read,
    error,
  }: ReadType<Data>, render: (read: Data) => ReactNode): ReactNode => (
    <>
      {error && renderFailure(error)}
      {read !== undefined && render(read)}
    </>
  );

  const renderArea = (): ReactNode => {
    if (area === Area.COOKIES) {
      if (access.data === false) {
        return (
          <AccessRequest
            siteOrigins={siteOrigins}
            text={rich('access.text', {
              site: site.domain,
            })}
            title={text('access.title')}
          />
        );
      }

      return renderRead(cookies, (read) => (
        <CookieBrowser
          {...actions}
          cookies={read}
          host={site.host}
          isPrivate={isPrivate}
          isSecure={site.origin.startsWith('https:')}
          storeId={storeId}
        />
      ));
    }

    if (area === Area.LOCAL_STORAGE || area === Area.SESSION_STORAGE) {
      return renderRead(area === Area.LOCAL_STORAGE ? local : session, (read) => (
        <ItemBrowser
          key={area}
          {...actions}
          area={area === Area.LOCAL_STORAGE ? StorageArea.LOCAL : StorageArea.SESSION}
          isKept={isKept}
          items={read}
          target={target}
        />
      ));
    }

    return renderRead(area === Area.CACHES ? caches : databases, (read) => (
      <CollectionBrowser
        collections={read}
        key={area}
        kind={area === Area.CACHES ? CollectionKind.CACHE : CollectionKind.INDEXED_DB}
        target={target}
      />
    ));
  };

  return (
    <>
      <SiteHeader
        host={site.host}
        onAllSites={() => {
          leave(onAllSites);
        }}
        onClear={() => {
          leave(askClearing);
        }}
        onProfiles={() => {
          leave(() => {
            setPage(SitePage.PROFILES);
          });
        }}
      />
      <AreaTabs area={area} counts={counts} onSelect={select} />
      <div aria-labelledby={toTabId(area)} className="flex min-h-0 flex-1 flex-col" id={AREA_PANEL_ID} role="tabpanel">
        {renderArea()}
      </div>
    </>
  );
};

export default SiteView;
