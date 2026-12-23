import { IntlMessageFormat } from 'intl-messageformat';
import {
  createContext,
  type ReactNode,
  use,
} from 'react';

import { BASE_LOCALE, type LocaleType } from './locales.constants';
import { findDateLocale, matchLocale } from './locales.utils';
import baseMessages from './locales/en-US.json';

export type MessageKeyType = keyof typeof baseMessages;
type MessagesType = Partial<Record<string, string>>;

const LOADERS = import.meta.glob<MessagesType>([
  './locales/*.json',
  '!./locales/en-US.json',
], {
  import: 'default',
});

type MessageValuesType = Record<string, number | string>;

export type TranslatorType = {
  // ! The language with the region of the browser: the order of a date, its hours, the first day of the week.
  dateLocale: string;
  formatDate: (time: number) => string;
  formatList: (items: string[]) => string;
  formatNumber: (value: number) => string;
  language: LocaleType;
  // ! `<b>` is the only markup, and every value stays plain text.
  rich: (key: MessageKeyType, values: MessageValuesType) => ReactNode;
  text: (key: MessageKeyType, values?: MessageValuesType) => string;
};

const createTranslator = (language: LocaleType, messages: MessagesType): TranslatorType => {
  const formats = new Map<MessageKeyType, IntlMessageFormat>();
  const dateLocale = findDateLocale(language, navigator.languages);
  const dateFormat = new Intl.DateTimeFormat(dateLocale, {
    dateStyle: 'short',
    timeStyle: 'short',
  });
  const listFormat = new Intl.ListFormat(language);
  const numberFormat = new Intl.NumberFormat(language);

  const formatOf = (key: MessageKeyType): IntlMessageFormat => {
    const known = formats.get(key);

    if (known) {
      return known;
    }

    const format = new IntlMessageFormat(new Map(Object.entries(messages)).get(key) ?? baseMessages[key], language);

    formats.set(key, format);

    return format;
  };

  return {
    dateLocale,
    formatDate: (time) => dateFormat.format(time),
    formatList: (items) => listFormat.format(items),
    formatNumber: (value) => numberFormat.format(value),
    language,
    rich: (key, values) => {
      let position = 0;

      return formatOf(key).format<ReactNode>({
        ...values,
        b: (chunks) => {
          position += 1;

          return <b key={position}>{chunks}</b>;
        },
      });
    },
    text: (key, values) => {
      const parts = formatOf(key).format<string>({
        ...values,
        b: (chunks) => chunks.join(''),
      });

      return Array.isArray(parts) ? parts.join('') : String(parts);
    },
  };
};

const readBrowserLocale = (): LocaleType =>
  navigator.languages.map((language) => matchLocale(language)).find((locale) => locale !== null) ?? BASE_LOCALE;

export const loadTranslator = async (chosen: LocaleType | null): Promise<TranslatorType> => {
  const language = chosen ?? readBrowserLocale();
  const load = new Map(Object.entries(LOADERS)).get(`./locales/${language}.json`);

  return createTranslator(language, load ? await load() : baseMessages);
};

export const TranslatorContext = createContext<TranslatorType | null>(null);

export const useTranslator = (): TranslatorType => {
  const translator = use(TranslatorContext);

  if (!translator) {
    throw new Error('useTranslator is called outside AppRoot.');
  }

  return translator;
};
