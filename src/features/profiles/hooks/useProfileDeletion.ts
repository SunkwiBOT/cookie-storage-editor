import { Trash } from 'lucide-react';

import { useApp } from '$features/app/app.context';
import useReport from '$hooks/useReport';
import { useTranslator } from '$i18n/translator';
import type { ProfileType } from '$lib/profiles/profiles';

import { toProfileHost } from '../profile.utils';

const useProfileDeletion = (): (profile: ProfileType) => void => {
  const {
    confirm,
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

  return (profile) => {
    confirm({
      description: rich('dialog.deleteProfile.text', {
        name: profile.name,
        site: toProfileHost(profile),
      }),
      icon: Trash,
      label: text('action.delete'),
      pendingLabel: text('action.deleting'),
      run: async () => {
        const isDeleted = await run('Deleting a profile', () => engine.deleteProfile(profile.id));

        if (isDeleted) {
          done('toast.profileDeleted.title', rich('toast.profileDeleted.text', {
            name: profile.name,
          }));
        }

        return isDeleted;
      },
      title: text('dialog.deleteProfile.title'),
    });
  };
};

export default useProfileDeletion;
