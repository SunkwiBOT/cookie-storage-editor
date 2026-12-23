import { useEffect, useState } from 'react';
import { browser } from 'wxt/browser';

import BottomBar from '$components/common/BottomBar';
import Button, { ButtonVariant } from '$components/common/Button';
import Field from '$components/common/Field';
import OptionCard from '$components/common/OptionCard';
import ScrollArea from '$components/common/ScrollArea';
import SelectField from '$components/common/SelectField';
import { useApp } from '$features/app/app.context';
import useDraft from '$hooks/useDraft';
import useReport from '$hooks/useReport';
import { useTranslator } from '$i18n/translator';
import { isPanelAvailable } from '$lib/panel/panel';
import {
  LayoutSetting,
  OpenSetting,
  settingsItem,
  type SettingsType,
  ThemeSetting,
} from '$lib/settings/settings';

import AccessCard from './AccessCard';
import LanguageField from './LanguageField';
import LocksCard from './LocksCard';
import ProfilesCard from './ProfilesCard';
import SettingsCard from './SettingsCard';

const THEMES = [
  ThemeSetting.SYSTEM,
  ThemeSetting.LIGHT,
  ThemeSetting.DARK,
];
const LAYOUTS = [
  LayoutSetting.LIST,
  LayoutSetting.PANES,
];
const OPENINGS = [
  OpenSetting.POPUP,
  OpenSetting.PANEL,
];

const toSaved = (draft: SettingsType): SettingsType => draft;

const SettingsPage = () => {
  const {
    settings,
  } = useApp();
  const {
    rich,
    text,
  } = useTranslator();
  const {
    done,
    run,
  } = useReport();
  const [
    changes,
    setChanges,
  ] = useState<Partial<SettingsType>>({});
  const {
    change,
    draft,
    isDirty,
  } = useDraft(settings, {
    changes,
    onChange: setChanges,
  }, toSaved);
  const title = text('settings.title');

  useEffect(() => {
    document.title = `${title} · ${browser.runtime.getManifest().name}`;
  }, [
    title,
  ]);

  const save = async (): Promise<void> => {
    if (await run('Saving the settings', () => settingsItem.setValue(draft))) {
      setChanges({});
      done('toast.settingsSaved.title', text('toast.settingsSaved.text'));
    }
  };

  return (
    <div className="flex h-full flex-col bg-background">
      <ScrollArea className="flex-1">
        <main className="mx-auto grid w-full max-w-260 content-start gap-5 px-5 py-8">
          <div className="flex flex-wrap items-baseline justify-between gap-x-4 gap-y-1">
            <h1 className="text-2xl font-semibold" tabIndex={-1}>{title}</h1>
            <p className="text-[13px] text-muted-foreground">
              {rich('settings.version', {
                version: browser.runtime.getManifest().version,
              })}
            </p>
          </div>
          <div className="grid items-start gap-5 lg:grid-cols-2">
            <div className="grid gap-5">
              <SettingsCard title={text('settings.display')}>
                <fieldset className="grid gap-2">
                  <legend className="mb-1.5 text-[13px] font-medium">{text('settings.layout')}</legend>
                  {LAYOUTS.map((layout) => (
                    <OptionCard
                      isChecked={draft.layout === layout}
                      key={layout}
                      name="layout"
                      onSelect={() => {
                        change({
                          layout,
                        });
                      }}
                      text={text(`settings.layout.${layout}.text`)}
                      title={text(`settings.layout.${layout}`)}
                    />
                  ))}
                </fieldset>
                <Field error={null} id="theme" label={text('settings.theme')}>
                  <SelectField
                    id="theme"
                    onChange={(theme) => {
                      change({
                        theme,
                      });
                    }}
                    options={THEMES.map((theme) => ({
                      label: text(`settings.theme.${theme}`),
                      value: theme,
                    }))}
                    value={draft.theme}
                  />
                </Field>
                <Field error={null} id="language" label={text('settings.language')}>
                  <LanguageField
                    id="language"
                    language={draft.language}
                    onChange={(language) => {
                      change({
                        language,
                      });
                    }}
                  />
                </Field>
              </SettingsCard>
              {isPanelAvailable() && (
                <SettingsCard title={text('settings.open')}>
                  <div aria-label={text('settings.open')} className="grid gap-2" role="radiogroup">
                    {OPENINGS.map((open) => (
                      <OptionCard
                        isChecked={draft.open === open}
                        key={open}
                        name="open"
                        onSelect={() => {
                          change({
                            open,
                          });
                        }}
                        text={text(`settings.open.${open}.text`)}
                        title={text(`settings.open.${open}`)}
                      />
                    ))}
                  </div>
                </SettingsCard>
              )}
            </div>
            <div className="grid gap-5">
              <AccessCard />
              <LocksCard />
              <ProfilesCard />
            </div>
          </div>
        </main>
      </ScrollArea>
      {isDirty && (
        <BottomBar aria-label={text('settings.unsaved')} className="block border-primary-emphasis bg-warning p-0 text-warning-foreground">
          <div className="mx-auto flex max-w-260 flex-wrap items-center justify-end gap-2 px-5 py-3">
            <p className="mr-auto font-semibold">{text('settings.unsaved')}</p>
            <Button
              className="text-foreground"
              onClick={() => {
                setChanges({});
              }}
              variant={ButtonVariant.OUTLINE}
            >
              {text('action.cancel')}
            </Button>
            <Button
              onClick={() => {
                void save();
              }}
              variant={ButtonVariant.PRIMARY}
            >
              {text('action.save')}
            </Button>
          </div>
        </BottomBar>
      )}
    </div>
  );
};

export default SettingsPage;
