import { Trash } from 'lucide-react';

import CutText from '$components/common/CutText';
import IconButton, { IconButtonTone } from '$components/common/IconButton';
import ScrollArea from '$components/common/ScrollArea';
import useProfileDeletion from '$features/profiles/hooks/useProfileDeletion';
import { toProfileHost } from '$features/profiles/profile.utils';
import useStorageItem from '$hooks/useStorageItem';
import { useTranslator } from '$i18n/translator';
import { profilesItem } from '$lib/profiles/profiles';

import SettingsCard from './SettingsCard';

const ProfilesCard = () => {
  const {
    formatDate,
    rich,
    text,
  } = useTranslator();
  const askDeletion = useProfileDeletion();
  const profiles = useStorageItem(profilesItem);

  return (
    <SettingsCard text={text('settings.profiles.text')} title={text('settings.profiles')}>
      <p className="text-[13px] text-muted-foreground">{text('profiles.encrypted')}</p>
      {profiles?.length === 0 && <p className="text-[13px] text-muted-foreground">{text('settings.profiles.empty')}</p>}
      {profiles && profiles.length > 0 && (
        <ScrollArea className="max-h-120 rounded-sm border" hasAutoScrollbar={true}>
          <ul>
            {profiles.map((profile) => {
              const host = toProfileHost(profile);

              return (
                <li className="flex items-center gap-2 border-b py-1.5 pr-1 pl-3 last:border-b-0 hover:bg-hover" key={profile.id}>
                  <div className="grid min-w-0 flex-1 text-[13px]">
                    <CutText className="font-semibold">{profile.name}</CutText>
                    <CutText className="text-xs text-muted-foreground">{host}</CutText>
                    <p className="text-xs text-muted-foreground">
                      {rich('profiles.detail', {
                        cookies: profile.cookies,
                        date: formatDate(profile.savedAt),
                        items: profile.items,
                      })}
                    </p>
                  </div>
                  <IconButton
                    icon={Trash}
                    label={text('action.delete')}
                    onClick={() => {
                      askDeletion(profile);
                    }}
                    target={`${profile.name}, ${host}`}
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

export default ProfilesCard;
