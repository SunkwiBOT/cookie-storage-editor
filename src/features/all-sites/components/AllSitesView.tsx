import {
  Cookie,
  Search,
  Trash,
} from 'lucide-react';
import { useMemo, useState } from 'react';

import CutText from '$components/common/CutText';
import EmptyState from '$components/common/EmptyState';
import ErrorText from '$components/common/ErrorText';
import IconButton, { IconButtonTone } from '$components/common/IconButton';
import PageHeading from '$components/common/PageHeading';
import VirtualList from '$components/common/VirtualList';
import { useApp } from '$features/app/app.context';
import AccessRequest from '$features/app/components/AccessRequest';
import { useAllSitesAccess, useStoreCookies } from '$features/app/hooks/useSiteQueries';
import { useLeaveGuard } from '$features/app/leave-guard.context';
import { openImport } from '$features/app/open-page.utils';
import CookieBrowser from '$features/cookies/components/CookieBrowser';
import useCookieClearing from '$features/cookies/hooks/useCookieClearing';
import BrowserToolbar from '$features/entries/components/BrowserToolbar';
import { matchesQuery } from '$features/entries/entry.utils';
import ExportView from '$features/transfer/components/ExportView';
import ImportView from '$features/transfer/components/ImportView';
import { readFailure } from '$hooks/useReport';
import { useTranslator } from '$i18n/translator';
import type { CookieType } from '$lib/cookies/cookie.types';
import { toBareDomain } from '$lib/cookies/cookie-identity.utils';
import { readSiteDomain } from '$lib/site/site.utils';
import { StorageArea } from '$lib/storage/page-storage';
import type { TabTargetType } from '$lib/tab/tab';
import type { PendingImportType } from '$lib/transfer/pending-import';
import { type ExportFormatType, TransferFormat } from '$lib/transfer/transfer.types';

enum AllSitesPage {
  EXPORT = 'export',
  IMPORT = 'import',
  LIST = 'list',
}

const FORMATS: readonly ExportFormatType[] = [
  TransferFormat.JSON,
  TransferFormat.NETSCAPE,
];

const groupBySite = (cookies: CookieType[]): Map<string, CookieType[]> => {
  const groups = Map.groupBy(cookies, ({
    domain,
  }) => readSiteDomain(toBareDomain(domain)));

  return new Map([
    ...groups,
  ].toSorted(([
    first,
  ], [
    second,
  ]) => first.localeCompare(second)));
};

type AllSitesViewPropsType = {
  onBack: () => void;
  onTaken: () => void;
  pendingImport: PendingImportType | null;
  tab: TabTargetType;
};

const AllSitesView = ({
  onBack,
  onTaken,
  pendingImport,
  tab,
}: AllSitesViewPropsType) => {
  const {
    confirm,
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
    page,
    setPage,
  ] = useState(pendingImport ? AllSitesPage.IMPORT : AllSitesPage.LIST);
  const [
    query,
    setQuery,
  ] = useState('');
  const [
    cookieQuery,
    setCookieQuery,
  ] = useState('');
  const [
    openSite,
    setOpenSite,
  ] = useState<string | null>(null);
  const {
    storeId,
    tabId,
  } = tab;
  const access = useAllSitesAccess();
  const {
    data: cookies,
    error,
  } = useStoreCookies(storeId, access.data === true);
  const {
    toClearing,
  } = useCookieClearing(storeId);

  const groups = useMemo(() => groupBySite(cookies ?? []), [
    cookies,
  ]);

  const showList = (): void => {
    setPage(AllSitesPage.LIST);
  };

  if (access.data === false) {
    return (
      <>
        <PageHeading onBack={onBack} title={text('allSites.title')} />
        <AccessRequest siteOrigins={null} text={text('allSites.text')} title={text('access.all')} />
      </>
    );
  }

  if (!cookies) {
    return (
      <>
        <PageHeading onBack={onBack} title={text('allSites.title')} />
        {error && <div className="p-3.5"><ErrorText>{text(readFailure(error))}</ErrorText></div>}
      </>
    );
  }

  if (page === AllSitesPage.IMPORT) {
    return (
      <ImportView
        area={StorageArea.LOCAL}
        onBack={showList}
        onTaken={onTaken}
        pending={pendingImport}
        site={null}
        storeId={storeId}
        tabId={tabId}
      />
    );
  }

  const siteCookies = openSite === null ? undefined : groups.get(openSite);
  const wanted = query.trim().toLowerCase();
  const shown = [
    ...groups,
  ].filter(([
    site,
    found,
  ]) => site.includes(wanted) || found.some(({
    domain,
  }) => toBareDomain(domain).includes(wanted))).map(([
    site,
    found,
  ]) => ({
    found,
    id: site,
  }));
  const exported = openSite === null ? cookies : siteCookies ?? [];

  if (page === AllSitesPage.EXPORT) {
    return (
      <ExportView
        areas={[
          'cookies',
        ]}
        data={{
          cookies: exported,
          localStorage: [],
          sessionStorage: [],
        }}
        formats={FORMATS}
        found={(openSite === null ? wanted : cookieQuery) === ''
          ? undefined
          : {
              cookies: openSite === null
                ? shown.flatMap(({
                    found,
                  }) => found)
                : exported.filter((cookie) => matchesQuery(cookie, cookieQuery)),
              localStorage: [],
              sessionStorage: [],
            }}
        initialAreas={[
          'cookies',
        ]}
        isDenied={false}
        name={openSite}
        onBack={showList}
        origin=""
      />
    );
  }

  const exportAll = (): void => {
    setPage(AllSitesPage.EXPORT);
  };
  const importAny = (): void => {
    openImport(tab.isPrivate, surface, tabId, () => {
      setPage(AllSitesPage.IMPORT);
    });
  };

  if (openSite !== null) {
    return (
      <>
        <PageHeading
          onBack={() => {
            leave(() => {
              setOpenSite(null);
              setCookieQuery('');
            });
          }}
          title={openSite}
        />
        <CookieBrowser
          cookies={siteCookies ?? []}
          host={openSite}
          isPrivate={tab.isPrivate}
          isSecure={true}
          onExport={() => {
            leave(exportAll);
          }}
          onImport={() => {
            leave(importAny);
          }}
          onSearch={setCookieQuery}
          query={cookieQuery}
          storeId={storeId}
        />
      </>
    );
  }

  return (
    <>
      <PageHeading onBack={onBack} title={text('allSites.title')} />
      <BrowserToolbar
        onExport={exportAll}
        onImport={importAny}
        onSearch={setQuery}
        query={query}
        searchLabel={text('allSites.search')}
        searchPlaceholder={text('allSites.search')}
        total={cookies.length}
      />
      <VirtualList
        className="flex-1"
        isSingleStop={false}
        isUnfaded={false}
        items={shown}
        pinnedId={null}
        renderItem={({
          found,
          id: site,
        }) => (
          <div className="flex items-center border-b focus-within:bg-hover hover:bg-hover">
            <button
              className="flex min-w-0 flex-1 items-center gap-3 py-1.5 pl-3.5 text-left text-[13px] focus-visible:-outline-offset-2"
              onClick={() => {
                setOpenSite(site);
              }}
              type="button"
            >
              <CutText className="flex-1 font-semibold">{site}</CutText>
              <span className="text-muted-foreground">
                {rich('allSites.count', {
                  count: found.length,
                })}
              </span>
            </button>
            <IconButton
              className="mx-1.5 size-7"
              icon={Trash}
              label={text('action.delete')}
              onClick={() => {
                confirm({
                  ...toClearing(found, {
                    site,
                    textKey: 'dialog.deleteSite.text',
                  }),
                  icon: Trash,
                  label: text('action.delete'),
                  pendingLabel: text('action.deleting'),
                  title: text('dialog.deleteSite.title'),
                });
              }}
              target={site}
              tone={IconButtonTone.DANGER}
            />
          </div>
        )}
      >
        {cookies.length === 0 && (
          <EmptyState icon={Cookie} text={text('allSites.empty.text')} title={text('allSites.empty.title')} />
        )}
        {cookies.length > 0 && shown.length === 0 && (
          <EmptyState icon={Search} text={rich('search.none.text', {
            query,
          })} title={text('search.none.title')}
          />
        )}
      </VirtualList>
    </>
  );
};

export default AllSitesView;
