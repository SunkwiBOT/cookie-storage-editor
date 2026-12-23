import LeaveGuard from './LeaveGuard';
import SiteContent, { type SiteContentPropsType } from './SiteContent';

const SiteApp = ({
  initialPage,
  tabId,
}: SiteContentPropsType) => (
  <LeaveGuard>
    <SiteContent initialPage={initialPage} tabId={tabId} />
  </LeaveGuard>
);

export default SiteApp;
