import { useQuery, useQueryClient } from '@tanstack/react-query';
import { X } from 'lucide-react';
import { useEffect } from 'react';
import { browser } from 'wxt/browser';

import CutText from '$components/common/CutText';
import IconButton, { IconButtonTone } from '$components/common/IconButton';
import ScrollArea from '$components/common/ScrollArea';
import { useApp } from '$features/app/app.context';
import { QueryKey } from '$features/app/query-keys.constants';
import useReport from '$hooks/useReport';
import { useTranslator } from '$i18n/translator';
import { ALL_SITES_PATTERN } from '$lib/access/access';

import SettingsCard from './SettingsCard';

const toLabel = (origin: string): string => origin.replace(/^\*:\/\/(?:\*\.)?/u, '').replace(/\/\*$/u, '');

const AccessCard = () => {
  const {
    engine,
  } = useApp();
  const {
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
    data: origins,
  } = useQuery({
    queryFn: () => engine.listGrantedOrigins(),
    queryKey: [
      QueryKey.ORIGINS,
    ],
  });

  useEffect(() => {
    const refresh = (): void => {
      void client.invalidateQueries({
        queryKey: [
          QueryKey.ORIGINS,
        ],
      });
    };

    browser.permissions.onAdded.addListener(refresh);
    browser.permissions.onRemoved.addListener(refresh);

    return () => {
      browser.permissions.onAdded.removeListener(refresh);
      browser.permissions.onRemoved.removeListener(refresh);
    };
  }, [
    client,
  ]);

  const remove = async (origin: string, label: string): Promise<void> => {
    await run('Removing an access', async () => {
      const isRemoved = await engine.revokeAccess(origin);

      if (!await engine.hasAccess([
        origin,
      ])) {
        done('toast.accessRemoved.title', origin === ALL_SITES_PATTERN
          ? text('toast.accessAllRemoved.text')
          : rich('toast.accessRemoved.text', {
              site: label,
            }));
      } else if (isRemoved || await engine.hasAccess([
        ALL_SITES_PATTERN,
      ])) {
        warn('toast.accessKept.title', rich('toast.accessKept.text', {
          site: label,
        }));
      } else {
        throw new Error('The browser kept the access.');
      }
    });
  };

  return (
    <SettingsCard text={text('settings.access.text')} title={text('settings.access')}>
      {origins?.length === 0 && <p className="text-[13px] text-muted-foreground">{text('settings.access.empty')}</p>}
      {origins && origins.length > 0 && (
        <ScrollArea className="max-h-120 rounded-sm border" hasAutoScrollbar={true}>
          <ul>
            {origins.map((origin) => {
              const label = origin === ALL_SITES_PATTERN ? text('settings.access.all') : toLabel(origin);

              return (
                <li className="flex items-center gap-2 border-b py-1 pr-1 pl-3 last:border-b-0 hover:bg-hover" key={origin}>
                  <CutText className="flex-1 text-[13px] font-semibold">{label}</CutText>
                  <IconButton
                    icon={X}
                    label={text('settings.access.remove')}
                    onClick={() => {
                      void remove(origin, label);
                    }}
                    target={label}
                    tone={IconButtonTone.DANGER}
                  />
                </li>
              );
            })}
          </ul>
        </ScrollArea>
      )}
    </SettingsCard>
  );
};

export default AccessCard;
