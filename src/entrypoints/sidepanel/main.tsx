import { Surface } from '$features/app/app.context';
import SiteApp from '$features/app/components/SiteApp';
import { mountPage } from '$features/app/mount';
import { SitePage } from '$features/app/site-page.constants';

mountPage(Surface.PANEL, <SiteApp initialPage={SitePage.BROWSE} tabId={null} />);
