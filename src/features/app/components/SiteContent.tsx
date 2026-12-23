import { Globe, Unplug } from 'lucide-react';
import {
  type ReactNode,
  useEffect,
  useRef,
  useState,
} from 'react';

import EmptyState from '$components/common/EmptyState';
import AllSitesView from '$features/all-sites/components/AllSitesView';
import useHandler from '$hooks/useHandler';
import { useTranslator } from '$i18n/translator';
import { logError } from '$lib/log.utils';
import type { TabTargetType } from '$lib/tab/tab';
import type { PendingImportType } from '$lib/transfer/pending-import';

import { useApp } from '../app.context';
import useBrowserEvents from '../hooks/useBrowserEvents';
import useKeptTab from '../hooks/useKeptTab';
import { useTab } from '../hooks/useSiteQueries';
import { SitePage } from '../site-page.constants';
import AccessRequest from './AccessRequest';
import SiteHeader from './SiteHeader';
import SiteView from './SiteView';

export type SiteContentPropsType = {
  initialPage: SitePage;
  // ! `null` follows the tab shown in this window.
  tabId: number | null;
};

const toSiteId = (tab: TabTargetType | null | undefined): string => `${String(tab?.tabId)} ${tab?.site?.origin ?? ''}`;
const toStoreId = (tab: TabTargetType | null | undefined): string => String(tab?.storeId);

const SiteContent = ({
  initialPage,
  tabId,
}: SiteContentPropsType) => {
  const {
    engine,
  } = useApp();
  const {
    text,
  } = useTranslator();
  const [
    isShowingAllSites,
    setIsShowingAllSites,
  ] = useState(false);
  const {
    data: readTab,
    error: tabError,
  } = useTab(tabId);
  // ! The cookies of all sites need no page: they stay when the tab closes.
  const isClosed = tabError !== null && !(isShowingAllSites && readTab);
  const current = isClosed ? null : readTab;
  const [
    firstPage,
    setFirstPage,
  ] = useState(initialPage);

  const [
    pendingImport,
    setPendingImport,
  ] = useState<PendingImportType | null | undefined>();

  const {
    isKept,
    tab,
  } = useKeptTab(current, isShowingAllSites ? toStoreId : toSiteId);

  const isAsked = useRef(false);

  // ! Asked for once: a tab shown again later has nothing waiting.
  useEffect(() => {
    if (current === undefined || isAsked.current) {
      return;
    }

    isAsked.current = true;

    const take = async (): Promise<void> => {
      let pending: PendingImportType | null = null;

      try {
        pending = current && await engine.takePendingImport(current);
      } catch (e: unknown) {
        logError('Reading the import under way', e);
      }

      setPendingImport(pending);
      setIsShowingAllSites(pending !== null && pending.target.site === null);
    };

    void take();
  }, [
    current,
    engine,
  ]);

  useBrowserEvents([
    current?.tabId,
    readTab?.tabId,
    tab?.tabId,
  ]);

  const showAllSites = (): void => {
    setIsShowingAllSites(true);
  };

  const forgetImport = (): void => {
    setPendingImport(null);
  };

  const forgetFirstPage = useHandler(() => {
    setFirstPage(SitePage.BROWSE);
  });

  if (pendingImport === undefined) {
    return null;
  }

  let content: ReactNode = null;

  if (tab && isShowingAllSites) {
    content = (
      <AllSitesView
        onBack={() => {
          setIsShowingAllSites(false);
        }}
        onTaken={forgetImport}
        pendingImport={pendingImport}
        tab={tab}
      />
    );
  } else if (tab?.site) {
    const {
      isPrivate,
      site,
      storeId,
      tabId: shownTabId,
    } = tab;

    content = (
      <SiteView
        initialPage={firstPage}
        isKept={isKept}
        isPrivate={isPrivate}
        key={toSiteId(tab)}
        onAllSites={showAllSites}
        onOpened={forgetFirstPage}
        onTaken={forgetImport}
        pendingImport={pendingImport}
        target={{
          site,
          storeId,
          tabId: shownTabId,
        }}
      />
    );
  } else if (tab) {
    content = (
      <>
        <SiteHeader host={null} onAllSites={showAllSites} />
        {tab.isAddressHidden
          ? <AccessRequest siteOrigins={null} text={text('access.unknown.text')} title={text('access.unknown.title')} />
          : <EmptyState icon={Globe} text={text('access.none.text')} title={text('access.none.title')} />}
      </>
    );
  } else if (isClosed) {
    content = <EmptyState icon={Unplug} text={text('access.closed.text')} title={text('access.closed.title')} />;
  }

  return <main className="flex h-full min-h-0 flex-col">{content}</main>;
};

export default SiteContent;
