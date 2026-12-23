import { LockOpen } from 'lucide-react';

import Button, { ButtonVariant } from '$components/common/Button';
import CutText from '$components/common/CutText';
import IconButton, { IconButtonTone } from '$components/common/IconButton';
import ScrollArea from '$components/common/ScrollArea';
import Tip from '$components/common/Tip';
import { useApp } from '$features/app/app.context';
import { toCookieAddress } from '$features/cookies/cookie-entries.utils';
import useReport from '$hooks/useReport';
import useStorageItem from '$hooks/useStorageItem';
import { useTranslator } from '$i18n/translator';
import { locksItem, LockStatus } from '$lib/locks/locks';

import SettingsCard from './SettingsCard';

const LocksCard = () => {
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
  } = useReport();
  const locks = useStorageItem(locksItem);

  return (
    <SettingsCard text={text('settings.locks.text')} title={text('settings.locks')}>
      <p className="text-[13px] text-muted-foreground">{text('settings.locks.encrypted')}</p>
      {locks?.length === 0 && <p className="text-[13px] text-muted-foreground">{text('settings.locks.empty')}</p>}
      {locks && locks.length > 0 && (
        <ScrollArea className="max-h-120 rounded-sm border" hasAutoScrollbar={true}>
          <ul>
            {locks.map(({
              cookie,
              id,
              status,
            }) => (
              <li className="flex flex-wrap items-center justify-end gap-2 border-b py-1 pr-1 pl-3 last:border-b-0 hover:bg-hover" key={id}>
                <span className="grid min-w-32 flex-1 text-[13px]">
                  <CutText className="font-semibold">{cookie.name}</CutText>
                  <CutText className="text-xs text-muted-foreground">
                    {toCookieAddress(cookie)}
                  </CutText>
                </span>
                {status === LockStatus.UNREADABLE && (
                  <Tip content={text('failure.undecryptable')}>
                    <span className="rounded-sm bg-warning px-1.5 py-0.5 text-xs font-medium text-warning-foreground" tabIndex={0}>
                      {text('settings.locks.unreadable')}
                    </span>
                  </Tip>
                )}
                {status === LockStatus.PAUSED && (
                  <>
                    <Tip content={text('settings.locks.pausedHint')}>
                      <span className="rounded-sm bg-warning px-1.5 py-0.5 text-xs font-medium text-warning-foreground" tabIndex={0}>
                        {text('settings.locks.paused')}
                      </span>
                    </Tip>
                    <Button
                      onClick={() => {
                        void run('Resuming a lock', () => engine.resumeLock(id));
                      }}
                      variant={ButtonVariant.OUTLINE}
                    >
                      {text('action.resume')}
                    </Button>
                  </>
                )}
                <IconButton
                  icon={LockOpen}
                  label={text('action.unlock')}
                  onClick={() => {
                    void run('Unlocking a cookie', () => engine.unlockCookie(id)).then((isUnlocked) => {
                      if (isUnlocked) {
                        done('toast.unlocked.title', rich('toast.unlocked.text', {
                          name: cookie.name,
                        }));
                      }
                    });
                  }}
                  target={cookie.name}
                  tone={IconButtonTone.NEUTRAL}
                />
              </li>
            ))}
          </ul>
        </ScrollArea>
      )}
    </SettingsCard>
  );
};

export default LocksCard;
