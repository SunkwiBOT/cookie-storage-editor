import { LOCALE_NAMES, type LocaleType } from './locales.constants';

const isLocale = (value: string): value is LocaleType => value in LOCALE_NAMES;

export const listLocales = (): LocaleType[] => Object.keys(LOCALE_NAMES).filter((locale) => isLocale(locale));

const REGIONAL_LANGUAGES: Readonly<Record<string, LocaleType>> = {
  en: 'en-US',
  es: 'es-419',
  nb: 'no',
  nn: 'no',
  pt: 'pt-BR',
  sv: 'sv-SE',
};

const TRADITIONAL_CHINESE = /^zh-(?:hant|hk|mo|tw)/iu;

export const matchLocale = (language: string): LocaleType | null => {
  if (isLocale(language)) {
    return language;
  }

  const base = language.toLowerCase().split('-')[0] ?? '';

  if (base === 'zh') {
    return TRADITIONAL_CHINESE.test(language) ? 'zh-TW' : 'zh-CN';
  }

  if (language.toLowerCase() === 'es-es') {
    return 'es-ES';
  }

  return REGIONAL_LANGUAGES[base] ?? (isLocale(base) ? base : null);
};

// ! English is one language here, but its dates are not written alike in London and in New York.
export const findDateLocale = (language: LocaleType, browserLanguages: readonly string[]): string =>
  browserLanguages.find((own) => matchLocale(own) === language) ?? language;
