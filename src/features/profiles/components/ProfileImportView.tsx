import { useState } from 'react';

import BottomBar from '$components/common/BottomBar';
import Button, { ButtonVariant } from '$components/common/Button';
import ErrorText from '$components/common/ErrorText';
import Field, { INPUT_CLASS_NAME } from '$components/common/Field';
import PageContent from '$components/common/PageContent';
import PageHeading from '$components/common/PageHeading';
import { useApp } from '$features/app/app.context';
import { useDirtyFlag, useLeaveGuard } from '$features/app/leave-guard.context';
import { SitePage } from '$features/app/site-page.constants';
import ImportFields from '$features/transfer/components/ImportFields';
import useImportSource from '$features/transfer/hooks/useImportSource';
import useReport from '$hooks/useReport';
import { useTranslator } from '$i18n/translator';
import { toProfileContent } from '$lib/profiles/profile-file.utils';
import type { SiteTargetType } from '$lib/site/site.utils';

import { MAX_NAME_LENGTH } from '../profile.constants';

type ProfileImportViewPropsType = {
  onBack: () => void;
  target: SiteTargetType;
};

const ProfileImportView = ({
  onBack,
  target,
}: ProfileImportViewPropsType) => {
  const {
    site,
    tabId,
  } = target;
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
  const {
    leave,
  } = useLeaveGuard();
  const state = useImportSource(site);
  const [
    typedName,
    setTypedName,
  ] = useState<string | null>(null);
  const [
    isPending,
    setIsPending,
  ] = useState(false);
  const {
    isMoving,
    parsed: read,
    source,
    sources: [
      foreign,
    ],
  } = state;
  const held = read && read.format !== null ? toProfileContent(read, site) : null;
  const isEmpty = !held || Object.values(held.data).every((entries) => entries.length === 0);
  const isForeign = foreign !== undefined && !isMoving && (read?.origin !== undefined || isEmpty);
  const content = isForeign ? null : held;
  const parsed = read && content
    ? {
        ...read,
        cookies: content.data.cookies,
        localStorage: [
          {
            items: content.data.localStorage,
          },
        ],
        problems: content.problems,
        sessionStorage: [
          {
            items: content.data.sessionStorage,
          },
        ],
      }
    : read;
  const name = (typedName ?? read?.name ?? '').slice(0, MAX_NAME_LENGTH);
  const label = name.trim();
  const canImport = content !== null && label !== '' && !isEmpty;

  useDirtyFlag(source !== '', state.clear);

  const save = async (): Promise<void> => {
    if (!content) {
      return;
    }

    setIsPending(true);

    try {
      if (await run('Importing a profile', () => engine.importProfile(label, target, content.data))) {
        done('toast.profileImported.title', rich('toast.profileImported.text', {
          name: label,
          site: site.host,
        }));
        onBack();
      }
    } finally {
      setIsPending(false);
    }
  };

  return (
    <form
      className="flex min-h-0 flex-1 flex-col"
      onSubmit={(event) => {
        event.preventDefault();
        void save();
      }}
    >
      <PageHeading
        onBack={() => {
          leave(onBack);
        }}
        title={text('profiles.import')}
      />
      <PageContent>
        <ImportFields
          page={SitePage.PROFILE_IMPORT}
          site={site}
          state={{
            ...state,
            // ! A profile keeps nothing of another site.
            foreignHosts: [],
            parsed,
          }}
          tabId={tabId}
        />
        {isForeign && (
          <ErrorText>
            {rich('profiles.import.otherSite', {
              origin: foreign.id,
            })}
          </ErrorText>
        )}
        {content && (
          <Field error={null} id="profile-name" label={text('profiles.name')}>
            <input
              autoComplete="off"
              className={INPUT_CLASS_NAME}
              id="profile-name"
              maxLength={MAX_NAME_LENGTH}
              onChange={({
                target: field,
              }) => {
                setTypedName(field.value);
              }}
              placeholder={text('profiles.namePlaceholder')}
              spellCheck={false}
              value={name}
            />
          </Field>
        )}
      </PageContent>
      <BottomBar>
        <Button disabled={isPending} onClick={onBack} variant={ButtonVariant.OUTLINE}>{text('action.cancel')}</Button>
        <Button disabled={!canImport} isPending={isPending} type="submit" variant={ButtonVariant.PRIMARY}>
          {text(isPending ? 'action.importing' : 'action.import')}
        </Button>
      </BottomBar>
    </form>
  );
};

export default ProfileImportView;
