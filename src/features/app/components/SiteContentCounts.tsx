import { useTranslator } from '$i18n/translator';
import type { SiteContentCountType } from '$lib/site/clear-site';

import { AREA_LABELS, AREAS } from '../area.constants';

type SiteContentCountsPropsType = {
  content: SiteContentCountType;
};

const SiteContentCounts = ({
  content: {
    cookies,
    ...counts
  },
}: SiteContentCountsPropsType) => {
  const {
    formatNumber,
    rich,
    text,
  } = useTranslator();
  const shown = {
    ...counts,
    cookies: cookies?.deletable,
  };

  return (
    <>
      <ul className="grid gap-0.5">
        {AREAS.map((area) => {
          const count = shown[area];

          return count !== undefined && (
            <li className="flex justify-between gap-3" key={area}>
              <span className="shrink-0">{text(AREA_LABELS[area])}</span>
              {count === null ? <span className="text-right">{text('databases.unreadable')}</span> : <b>{formatNumber(count)}</b>}
            </li>
          );
        })}
      </ul>
      {!cookies && <p>{text('dialog.clearSite.noAccess')}</p>}
      {cookies && cookies.locked > 0 && (
        <p>
          {rich('dialog.clearLocked.text', {
            count: cookies.locked,
          })}
        </p>
      )}
    </>
  );
};

export default SiteContentCounts;
