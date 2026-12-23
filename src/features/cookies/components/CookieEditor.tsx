import { type ReactNode, useState } from 'react';

import Checkbox from '$components/common/Checkbox';
import Field, { CODE_INPUT_CLASS_NAME } from '$components/common/Field';
import SelectField from '$components/common/SelectField';
import { useDirtyFlag } from '$features/app/leave-guard.context';
import EditorShell from '$features/entries/components/EditorShell';
import ValueField from '$features/entries/components/ValueField';
import { hasJsonError } from '$features/entries/value.utils';
import useDraft, { type DraftStoreType } from '$hooks/useDraft';
import useFieldReveal from '$hooks/useFieldReveal';
import { useTranslator } from '$i18n/translator';
import { CookieSameSite, type CookieType } from '$lib/cookies/cookie.types';
import { MAX_NAME_AND_VALUE_BYTES } from '$lib/cookies/cookie-validation.utils';

import {
  type CookieErrorsType,
  CookieField,
  findCookieErrors,
} from '../cookie-errors.utils';
import {
  type CookieDraftType,
  toCookieDraft,
  toEditedCookie,
} from '../cookie-form.utils';
import { formatExampleDate } from '../local-date.utils';
import ExpiryField from './ExpiryField';

type CookieEditorPropsType = {
  cookie: CookieType;
  isGone: boolean;
  isInline: boolean;
  isNew: boolean;
  onCancel: () => void;
  onDelete?: () => void;
  onSave: (cookie: CookieType) => Promise<void>;
  store: DraftStoreType<CookieDraftType>;
};

const SAME_SITE_LABELS: readonly [
  CookieSameSite,
  string | null,
][] = [
  [
    CookieSameSite.LAX,
    'Lax',
  ],
  [
    CookieSameSite.STRICT,
    'Strict',
  ],
  [
    CookieSameSite.NONE,
    'None',
  ],
  [
    CookieSameSite.UNSPECIFIED,
    null,
  ],
];

type FlagType = 'hostOnly' | 'httpOnly' | 'isSession' | 'secure';

const CookieEditor = ({
  cookie,
  isGone,
  isInline,
  isNew,
  onCancel,
  onDelete,
  onSave,
  store,
}: CookieEditorPropsType) => {
  const {
    dateLocale,
    rich,
    text,
  } = useTranslator();
  const toSaved = (edited: CookieDraftType): CookieType => toEditedCookie(edited, isNew ? null : cookie);
  const {
    change,
    discard,
    draft,
    isDirty,
  } = useDraft(toCookieDraft(cookie), store, toSaved);
  const [
    errors,
    setErrors,
  ] = useState<CookieErrorsType>({});

  const revealField = useFieldReveal();

  useDirtyFlag(isDirty, discard);

  const errorOf = (field: CookieField): ReactNode => {
    const key = errors[field];

    return key === undefined
      ? null
      : rich(key, {
          date: formatExampleDate(dateLocale),
          example: 'example.com',
          limit: MAX_NAME_AND_VALUE_BYTES,
        });
  };

  const describe = (field: CookieField) => errors[field] === undefined
    ? {}
    : {
        'aria-describedby': `${field}-error`,
        'aria-invalid': true,
      };

  const save = async (): Promise<void> => {
    const next = toSaved(draft);
    const found = findCookieErrors(next, hasJsonError(draft.value));
    const [
      first,
    ] = Object.keys(found);

    setErrors(found);

    if (first === undefined) {
      await onSave(next);
    } else {
      revealField(first);
    }
  };

  const flags: readonly [
    FlagType,
    string,
  ][] = [
    [
      'isSession',
      text('field.session'),
    ],
    [
      'secure',
      'Secure',
    ],
    [
      'httpOnly',
      'HttpOnly',
    ],
    [
      'hostOnly',
      text('field.hostOnly'),
    ],
  ];

  return (
    <EditorShell
      isGone={isGone}
      isInline={isInline}
      isNew={isNew}
      onCancel={onCancel}
      onDelete={onDelete}
      onSave={save}
    >
      <Field error={errorOf(CookieField.NAME)} id={CookieField.NAME} label={text('field.name')}>
        <input
          {...describe(CookieField.NAME)}
          autoComplete="off"
          autoFocus={isNew}
          className={CODE_INPUT_CLASS_NAME}
          id={CookieField.NAME}
          onChange={({
            target,
          }) => {
            change({
              name: target.value,
            });
          }}
          spellCheck={false}
          value={draft.name}
        />
      </Field>
      <ValueField
        draft={draft.value}
        error={errorOf(CookieField.VALUE)}
        id={CookieField.VALUE}
        isNew={isNew}
        onChange={(value) => {
          change({
            value,
          });
        }}
        saved={cookie.value}
      />
      <div className="grid gap-3">
        <div className="grid grid-cols-2 gap-3">
          <Field error={errorOf(CookieField.DOMAIN)} id={CookieField.DOMAIN} label={text('field.domain')}>
            <input
              {...describe(CookieField.DOMAIN)}
              autoComplete="off"
              className={CODE_INPUT_CLASS_NAME}
              id={CookieField.DOMAIN}
              onChange={({
                target,
              }) => {
                change({
                  domain: target.value,
                });
              }}
              spellCheck={false}
              value={draft.domain}
            />
          </Field>
          <Field error={errorOf(CookieField.PATH)} id={CookieField.PATH} label={text('field.path')}>
            <input
              {...describe(CookieField.PATH)}
              autoComplete="off"
              className={CODE_INPUT_CLASS_NAME}
              id={CookieField.PATH}
              onChange={({
                target,
              }) => {
                change({
                  path: target.value,
                });
              }}
              spellCheck={false}
              value={draft.path}
            />
          </Field>
        </div>
        <div className="flex flex-wrap gap-3 [&>*:first-child]:min-w-56 [&>*:first-child]:flex-3 [&>*:last-child]:min-w-32 [&>*:last-child]:flex-2">
          <Field error={errorOf(CookieField.EXPIRES)} id={CookieField.EXPIRES} label={text('field.expires')}>
            <ExpiryField
              {...describe(CookieField.EXPIRES)}
              id={CookieField.EXPIRES}
              isDisabled={draft.isSession}
              localDate={draft.expires}
              onChange={(expires) => {
                change({
                  expires,
                });
              }}
            />
          </Field>
          <Field error={errorOf(CookieField.SAME_SITE)} id={CookieField.SAME_SITE} label={text('field.sameSite')}>
            <SelectField
              {...describe(CookieField.SAME_SITE)}
              id={CookieField.SAME_SITE}
              onChange={(sameSite) => {
                change({
                  sameSite,
                });
              }}
              options={SAME_SITE_LABELS.map(([
                value,
                label,
              ]) => ({
                label: label ?? text('field.sameSite.unset'),
                value,
              }))}
              value={draft.sameSite}
            />
          </Field>
        </div>
      </div>
      <div className="flex flex-wrap gap-x-4.5 gap-y-2.5">
        {flags.map(([
          flag,
          label,
        ]) => (
          <label className="flex items-center gap-2 text-[13px]" key={flag}>
            <Checkbox
              checked={draft[flag]}
              onChange={({
                target,
              }) => {
                change({
                  [flag]: target.checked,
                });
              }}
            />
            {label}
          </label>
        ))}
      </div>
      {draft.partitionKey?.topLevelSite !== undefined && (
        <p className="text-[13px] wrap-anywhere text-muted-foreground">
          {rich('field.partition', {
            site: draft.partitionKey.topLevelSite,
          })}
        </p>
      )}
    </EditorShell>
  );
};

export default CookieEditor;
