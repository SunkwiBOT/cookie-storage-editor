import { useTranslator } from '$i18n/translator';
import type { SiteType } from '$lib/site/site.utils';
import type { SiteActivityType } from '$lib/site/site-activity';

type SiteActivityPropsType = {
  activity: SiteActivityType;
  site: SiteType;
};

const SiteActivity = ({
  activity: {
    hasServiceWorker,
    otherTabs,
  },
  site: {
    domain,
    host,
  },
}: SiteActivityPropsType) => {
  const {
    rich,
  } = useTranslator();

  return (
    <>
      {otherTabs > 0 && (
        <p>
          {rich('session.otherTabs.text', {
            count: otherTabs,
            site: domain,
          })}
        </p>
      )}
      {hasServiceWorker && (
        <p>
          {rich('session.serviceWorker.text', {
            site: host,
          })}
        </p>
      )}
    </>
  );
};

export default SiteActivity;
