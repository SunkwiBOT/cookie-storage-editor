import { useQueryClient } from '@tanstack/react-query';
import { Eraser } from 'lucide-react';
import type { ReactNode } from 'react';

import useReport from '$hooks/useReport';
import { useTranslator } from '$i18n/translator';
import type { SiteTargetType } from '$lib/site/site.utils';

import { useApp } from '../app.context';
import {
  type Area,
  AREA_LABELS,
  AREAS,
} from '../area.constants';
import SiteActivity from '../components/SiteActivity';
import SiteContentCounts from '../components/SiteContentCounts';

const useSiteClearing = (target: SiteTargetType): () => void => {
  const {
    confirm,
    engine,
  } = useApp();
  const {
    formatList,
    rich,
    text,
  } = useTranslator();
  const {
    done,
    run,
    warn,
  } = useReport();
  const client = useQueryClient();
  const {
    site,
  } = target;
  const {
    domain,
    host,
  } = site;

  const clear = async (): Promise<void> => {
    const {
      cookies,
      heldDatabases,
      incomplete,
      otherTabs,
      returned,
    } = await engine.clearSite(target);
    const refused = {
      ...incomplete,
      cookies: cookies.failed > 0,
      localStorage: false,
      sessionStorage: false,
    };
    const listAreas = (isListed: (area: `${Area}`) => boolean): string =>
      formatList(AREAS.filter(isListed).map((area) => text(AREA_LABELS[area])));
    const refusedAreas = listAreas((area) => refused[area]);
    const returnedAreas = listAreas((area) => returned.some((other) => other === area));

    await client.invalidateQueries();

    const isPartial = refusedAreas !== '' || returnedAreas !== '' || heldDatabases > 0;
    const isOpenElsewhere = otherTabs > 0 && returnedAreas === '' && heldDatabases === 0;

    const description = (
      <>
        {!isPartial && (
          <p>
            {rich(cookies.locked > 0 ? 'toast.siteClearedLocked.text' : 'toast.siteCleared.text', {
              locked: cookies.locked,
              site: host,
            })}
          </p>
        )}
        {refusedAreas !== '' && (
          <p>
            {rich('toast.siteClearedPartial.text', {
              areas: refusedAreas,
              site: host,
            })}
          </p>
        )}
        {returnedAreas !== '' && (
          <p>
            {rich('session.returned.text', {
              areas: returnedAreas,
              site: host,
            })}
          </p>
        )}
        {heldDatabases > 0 && (
          <p>
            {rich('toast.siteClearedHeld.text', {
              count: heldDatabases,
              site: host,
            })}
          </p>
        )}
        {isOpenElsewhere && (
          <p>
            {rich('session.otherTabs.text', {
              count: otherTabs,
              site: domain,
            })}
          </p>
        )}
      </>
    );

    if (isPartial) {
      warn('toast.cleared.title', description);
    } else if (isOpenElsewhere) {
      warn('toast.siteCleared.title', description);
    } else {
      done('toast.siteCleared.title', description);
    }
  };

  const readContent = async (): Promise<ReactNode> => {
    let content: ReactNode = null;

    await run('Counting what a site saved', async () => {
      const [
        counts,
        activity,
      ] = await Promise.all([
        engine.countSiteContent(target),
        engine.readSiteActivity(target),
      ]);

      content = (
        <>
          <SiteContentCounts content={counts} />
          <SiteActivity activity={activity} site={site} />
        </>
      );
    });

    return content;
  };

  return () => {
    confirm({
      description: (
        <p>
          {rich('dialog.clearSite.text', {
            site: host,
          })}
        </p>
      ),
      icon: Eraser,
      label: text('action.deleteAll'),
      pendingLabel: text('action.deleting'),
      prepare: readContent,
      run: () => run('Deleting everything a site saved', clear),
      title: text('dialog.clearSite.title'),
    });
  };
};

export default useSiteClearing;
