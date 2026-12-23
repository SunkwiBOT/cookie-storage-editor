import { useQueryClient } from '@tanstack/react-query';
import {
  Bookmark,
  Download,
  Pencil,
  RefreshCw,
  RotateCcw,
  Trash,
  Upload,
} from 'lucide-react';
import { type ReactNode, useState } from 'react';

import ActionMenu from '$components/common/ActionMenu';
import Button, { ButtonVariant } from '$components/common/Button';
import EmptyState from '$components/common/EmptyState';
import Field, { INPUT_CLASS_NAME } from '$components/common/Field';
import { IconButtonTone } from '$components/common/IconButton';
import Notice, { NoticeTone } from '$components/common/Notice';
import PageContent from '$components/common/PageContent';
import PageHeading from '$components/common/PageHeading';
import { useApp } from '$features/app/app.context';
import { AREA_LABELS } from '$features/app/area.constants';
import AccessRequest from '$features/app/components/AccessRequest';
import SiteActivity from '$features/app/components/SiteActivity';
import { saveFile } from '$features/transfer/export.utils';
import useReport from '$hooks/useReport';
import useStorageItem from '$hooks/useStorageItem';
import { useTranslator } from '$i18n/translator';
import { belongsToSite } from '$lib/cookies/site-cookies.utils';
import { locksItem } from '$lib/locks/locks';
import { profilesItem, type ProfileType } from '$lib/profiles/profiles';
import { type SiteTargetType, toOriginPatterns } from '$lib/site/site.utils';

import useProfileDeletion from '../hooks/useProfileDeletion';
import { MAX_NAME_LENGTH } from '../profile.constants';
import ProfileName from './ProfileName';

type ProfilesViewPropsType = {
  hasDatabases: boolean;
  isAllowed: boolean;
  isPrivate: boolean;
  onBack: () => void;
  onImport: () => void;
  target: SiteTargetType;
};

const ProfilesView = ({
  hasDatabases,
  isAllowed,
  isPrivate,
  onBack,
  onImport,
  target,
}: ProfilesViewPropsType) => {
  const {
    confirm,
    engine,
  } = useApp();
  const {
    formatDate,
    formatList,
    rich,
    text,
  } = useTranslator();
  const {
    done,
    run,
    warn,
  } = useReport();
  const askDeletion = useProfileDeletion();
  const client = useQueryClient();
  const [
    name,
    setName,
  ] = useState('');
  const [
    isSaving,
    setIsSaving,
  ] = useState(false);
  const {
    domain,
    host,
    origin,
  } = target.site;
  const [
    renamedId,
    setRenamedId,
  ] = useState<string | null>(null);
  const saved = useStorageItem(profilesItem);
  const lockedCount = (useStorageItem(locksItem) ?? []).filter(({
    cookie,
    storeId,
  }) => storeId === target.storeId && belongsToSite(cookie, target.site)).length;
  const profiles = (saved ?? []).filter((profile) => profile.origin === origin);
  const lastUsedAt = Math.max(...profiles.map(({
    usedAt = 0,
  }) => usedAt), 0);

  const save = async (): Promise<void> => {
    const label = name.trim();

    setIsSaving(true);

    try {
      if (await run('Saving a profile', () => engine.saveProfile(label, target))) {
        setName('');
        done('toast.profileSaved.title', rich('toast.profileSaved.text', {
          name: label,
          site: host,
        }));
      }
    } finally {
      setIsSaving(false);
    }
  };

  const askRestoring = (profile: ProfileType): void => {
    const values = {
      name: profile.name,
      site: host,
    };

    confirm({
      description: (
        <>
          <p>{rich('dialog.restoreProfile.text', values)}</p>
          {lockedCount > 0 && (
            <p>
              {rich('dialog.clearLocked.text', {
                count: lockedCount,
              })}
            </p>
          )}
        </>
      ),
      icon: RotateCcw,
      label: text('action.restore'),
      pendingLabel: text('action.restoring'),
      prepare: async () => {
        let content: ReactNode = null;

        await run('Looking for what else runs for a site', async () => {
          content = <SiteActivity activity={await engine.readSiteActivity(target)} site={target.site} />;
        });

        return content;
      },
      run: () => run('Restoring a profile', async () => {
        const {
          expired,
          failed,
          locked,
          otherTabs,
          returned,
        } = await engine.restoreProfile(profile.id, target);
        const count = expired + failed;
        const hasReturned = returned.length > 0;
        const isWhole = count === 0 && locked === 0 && !hasReturned;

        await client.invalidateQueries();

        const description = (
          <>
            {isWhole && <p>{rich('toast.profileRestored.text', values)}</p>}
            {locked > 0 && (
              <p>
                {rich('toast.profileLocked.text', {
                  ...values,
                  count: locked,
                })}
              </p>
            )}
            {count > 0 && (
              <p>
                {rich('toast.profilePartial.text', {
                  ...values,
                  count,
                })}
              </p>
            )}
            {hasReturned && (
              <p>
                {rich('session.returned.text', {
                  areas: formatList(returned.map((area) => text(AREA_LABELS[area]))),
                  site: host,
                })}
              </p>
            )}
            {otherTabs > 0 && !hasReturned && (
              <p>
                {rich('session.otherTabs.text', {
                  count: otherTabs,
                  site: domain,
                })}
              </p>
            )}
          </>
        );

        if (isWhole && otherTabs === 0) {
          done('toast.profileRestored.title', description);
        } else {
          warn('toast.profileRestored.title', description);
        }
      }),
      title: text('dialog.restoreProfile.title'),
    });
  };

  const askUpdate = (profile: ProfileType): void => {
    confirm({
      description: rich('dialog.updateProfile.text', {
        name: profile.name,
        site: host,
      }),
      icon: RefreshCw,
      label: text('action.update'),
      pendingLabel: text('action.updating'),
      run: () => run('Updating a profile', async () => {
        await engine.updateProfile(profile.id, target);
        done('toast.profileUpdated.title', rich('toast.profileSaved.text', {
          name: profile.name,
          site: host,
        }));
      }),
      title: text('dialog.updateProfile.title'),
    });
  };

  const askFile = (profile: ProfileType): void => {
    confirm({
      description: text('export.warning'),
      icon: Download,
      isHarmless: true,
      label: text('action.saveFile'),
      pendingLabel: text('action.saving'),
      run: () => run('Saving a profile as a file', async () => {
        const file = `${host}-${profile.name.replaceAll(/[^\p{L}\p{N}]+/gu, '-')}.json`;

        saveFile(file, await engine.readProfileFile(profile.id), 'application/json');
        done('toast.exportSaved.title', rich('toast.exportSaved.text', {
          file,
        }));
      }),
      title: text('dialog.exportProfile.title'),
    });
  };

  const importButton = (
    <Button className="justify-self-start" icon={Upload} onClick={onImport} variant={ButtonVariant.OUTLINE}>
      {text('profiles.import')}
    </Button>
  );

  let creation: ReactNode = (
    <form
      className="grid gap-2"
      onSubmit={(event) => {
        event.preventDefault();

        if (name.trim() !== '') {
          void save();
        }
      }}
    >
      <Field error={null} id="profile-name" label={text('profiles.name')}>
        <input
          autoComplete="off"
          className={INPUT_CLASS_NAME}
          id="profile-name"
          maxLength={MAX_NAME_LENGTH}
          onChange={({
            target: field,
          }) => {
            setName(field.value);
          }}
          placeholder={text('profiles.namePlaceholder')}
          spellCheck={false}
          value={name}
        />
      </Field>
      <div className="flex flex-wrap gap-2">
        <Button
          disabled={name.trim() === ''}
          icon={Bookmark}
          isPending={isSaving}
          type="submit"
          variant={ButtonVariant.PRIMARY}
        >
          {text(isSaving ? 'action.saving' : 'profiles.save')}
        </Button>
        {importButton}
      </div>
    </form>
  );

  if (isPrivate) {
    creation = <Notice tone={NoticeTone.INFO}>{text('profiles.private')}</Notice>;
  } else if (!isAllowed) {
    creation = importButton;
  }

  return (
    <>
      <PageHeading onBack={onBack} title={text('profiles.title')} />
      <PageContent>
        <p className="text-[13px] text-muted-foreground">
          {rich('profiles.text', {
            site: host,
          })}
        </p>
        <p className="text-[13px] text-muted-foreground">{text('profiles.device')}</p>
        <p className="text-[13px] text-muted-foreground">{text('profiles.encrypted')}</p>
        {hasDatabases && <Notice tone={NoticeTone.INFO}>{text('profiles.databases')}</Notice>}
        {!isAllowed && (
          <AccessRequest
            siteOrigins={toOriginPatterns(target.site)}
            text={rich('access.text', {
              site: target.site.domain,
            })}
            title={text('access.title')}
          />
        )}
        {creation}
        {saved && profiles.length === 0 && !isPrivate && isAllowed && (
          <EmptyState icon={Bookmark} text={text('profiles.empty.text')} title={text('profiles.empty.title')} />
        )}
        <ul className="grid grid-cols-[minmax(0,1fr)] gap-2">
          {profiles.map((profile) => (
            <li className="flex items-center gap-2.5 rounded-sm border border-border-strong py-2.5 pr-1.5 pl-3" key={profile.id}>
              <div className="min-w-0 flex-1">
                <ProfileName
                  isEditing={profile.id === renamedId}
                  mark={lastUsedAt > 0 && profile.usedAt === lastUsedAt ? text('profiles.lastUsed') : null}
                  name={profile.name}
                  onClose={() => {
                    setRenamedId(null);
                  }}
                  onRename={(next) => run('Renaming a profile', () => engine.renameProfile(profile.id, next))}
                />
                {profile.id !== renamedId && (
                  <p className="text-xs text-muted-foreground">
                    {rich('profiles.detail', {
                      cookies: profile.cookies,
                      date: formatDate(profile.savedAt),
                      items: profile.items,
                    })}
                  </p>
                )}
              </div>
              {profile.id !== renamedId && (
                <>
                  <Button
                    disabled={!isAllowed}
                    onClick={() => {
                      askRestoring(profile);
                    }}
                    variant={ButtonVariant.OUTLINE}
                  >
                    {text('action.restore')}
                  </Button>
                  <ActionMenu
                    actions={[
                      ...isPrivate
                        ? []
                        : [
                            {
                              icon: RefreshCw,
                              isDisabled: !isAllowed,
                              label: text('profiles.update'),
                              onSelect: () => {
                                askUpdate(profile);
                              },
                              tone: IconButtonTone.NEUTRAL,
                            },
                          ],
                      {
                        icon: Pencil,
                        label: text('action.rename'),
                        onSelect: () => {
                          setRenamedId(profile.id);
                        },
                        tone: IconButtonTone.NEUTRAL,
                      },
                      {
                        icon: Download,
                        label: text('action.saveFile'),
                        onSelect: () => {
                          askFile(profile);
                        },
                        tone: IconButtonTone.NEUTRAL,
                      },
                      {
                        icon: Trash,
                        label: text('action.delete'),
                        onSelect: () => {
                          askDeletion(profile);
                        },
                        tone: IconButtonTone.DANGER,
                      },
                    ]}
                    label={text('action.actions')}
                    target={profile.name}
                  />
                </>
              )}
            </li>
          ))}
        </ul>
      </PageContent>
    </>
  );
};

export default ProfilesView;
