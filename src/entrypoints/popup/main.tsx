import { Surface } from '$features/app/app.context';
import SiteApp from '$features/app/components/SiteApp';
import { mountPage } from '$features/app/mount';
import { readSitePage } from '$features/app/site-page.utils';

// ! This page also opens in a tab, for what a popup cannot do.
const parameters = new URLSearchParams(location.search);
const tabId = parameters.get('tabId');

mountPage(
  tabId === null ? Surface.POPUP : Surface.TAB,
  <SiteApp
    initialPage={readSitePage(parameters.get('view'))}
    tabId={tabId === null ? null : Number(tabId)}
  />,
);
