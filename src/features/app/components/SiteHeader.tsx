import { useQuery } from '@tanstack/react-query';
import {
  Bookmark,
  Eraser,
  Eye,
  EyeOff,
  Globe,
  PanelRight,
  Settings,
} from 'lucide-react';
import { browser } from 'wxt/browser';

import CutText from '$components/common/CutText';
import IconButton, { IconButtonTone } from '$components/common/IconButton';
import { useTranslator } from '$i18n/translator';
import { logError } from '$lib/log.utils';
import { isPanelAvailable, openPanel } from '$lib/panel/panel';
import { interfaceStateItem } from '$lib/settings/settings';

import { Surface, useApp } from '../app.context';
import { QueryKey } from '../query-keys.constants';

type SiteHeaderPropsType = {
  host: string | null;
  onAllSites: () => void;
  onClear?: () => void;
  onProfiles?: () => void;
};

const SiteHeader = ({
  host,
  onAllSites,
  onClear,
  onProfiles,
}: SiteHeaderPropsType) => {
  const {
    interfaceState,
    surface,
  } = useApp();
  const {
    text,
  } = useTranslator();
  const canOpenPanel = surface === Surface.POPUP && isPanelAvailable();
  const {
    data: windowId,
  } = useQuery({
    enabled: canOpenPanel,
    queryFn: async () => (await browser.windows.getCurrent()).id ?? null,
    queryKey: [
      QueryKey.WINDOW,
    ],
  });
  const {
    areValuesMasked,
  } = interfaceState;

  return (
    <header className="flex items-center gap-1 py-2.5 pr-2.5 pl-3.5">
      <span
        aria-hidden={true}
        className="mr-1.5 grid size-6 shrink-0 place-items-center rounded-sm bg-primary text-xs font-bold text-primary-foreground uppercase"
      >
        {host?.replace(/^www\./u, '').charAt(0) ?? '?'}
      </span>
      <h1 className="min-w-0 flex-1 text-[15px] font-semibold" tabIndex={-1}>
        <CutText>{host ?? browser.runtime.getManifest().name}</CutText>
      </h1>
      <IconButton
        aria-pressed={areValuesMasked}
        icon={areValuesMasked ? EyeOff : Eye}
        label={text(areValuesMasked ? 'header.showValues' : 'header.hideValues')}
        onClick={() => {
          void interfaceStateItem.setValue({
            ...interfaceState,
            areValuesMasked: !areValuesMasked,
          });
        }}
        tone={IconButtonTone.NEUTRAL}
      />
      {onProfiles && (
        <IconButton icon={Bookmark} label={text('header.profiles')} onClick={onProfiles} tone={IconButtonTone.NEUTRAL} />
      )}
      {onClear && (
        <IconButton icon={Eraser} label={text('header.clearSite')} onClick={onClear} tone={IconButtonTone.DANGER} />
      )}
      <IconButton icon={Globe} label={text('header.allSites')} onClick={onAllSites} tone={IconButtonTone.NEUTRAL} />
      {canOpenPanel && typeof windowId === 'number' && (
        <IconButton
          icon={PanelRight}
          label={text('header.panel')}
          onClick={() => {
            openPanel(windowId)
              .then(() => {
                window.close();
              })
              .catch((e: unknown) => {
                logError('Opening the side panel', e);
              });
          }}
          tone={IconButtonTone.NEUTRAL}
        />
      )}
      <IconButton
        icon={Settings}
        label={text('header.settings')}
        onClick={() => {
          window.open(browser.runtime.getURL('/options.html'));
        }}
        tone={IconButtonTone.NEUTRAL}
      />
    </header>
  );
};

export default SiteHeader;
