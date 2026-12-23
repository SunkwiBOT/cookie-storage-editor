import SelectField from '$components/common/SelectField';
import {
  BASE_LOCALE,
  LOCALE_NAMES,
  type LocaleType,
} from '$i18n/locales.constants';
import { listLocales } from '$i18n/locales.utils';
import { useTranslator } from '$i18n/translator';

type LanguageFieldPropsType = {
  id: string;
  language: LocaleType | null;
  onChange: (language: LocaleType | null) => void;
};

const LanguageField = ({
  id,
  language,
  onChange,
}: LanguageFieldPropsType) => {
  const {
    language: shownLanguage,
    text,
  } = useTranslator();
  const namings = [
    shownLanguage,
    BASE_LOCALE,
  ].map((locale) => new Intl.DisplayNames(locale, {
    type: 'language',
  }));

  return (
    <SelectField
      id={id}
      onChange={onChange}
      options={[
        {
          label: text('settings.language.browser'),
          value: null,
        },
        ...listLocales().map((locale) => ({
          label: LOCALE_NAMES[locale],
          language: locale,
          otherNames: namings.map((naming) => naming.of(locale) ?? ''),
          value: locale,
        })),
      ]}
      search={{
        label: text('settings.language.search'),
        noResult: text('settings.language.none'),
      }}
      value={language}
    />
  );
};

export default LanguageField;
