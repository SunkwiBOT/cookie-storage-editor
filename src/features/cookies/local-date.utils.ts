const LOCAL_DATE_LENGTH = 'YYYY-MM-DDTHH:mm:ss'.length;
const TIME_LENGTH = 'HH:mm:ss'.length;
const DAY_FIELDS: readonly string[] = [
  'day',
  'month',
  'year',
];
const ISO_ORDER: readonly string[] = [
  'year',
  'month',
  'day',
  'hour',
  'minute',
  'second',
];
const ISO_START = /^\s*\d{4}\D/u;
const ISO_SEPARATOR = 't';
const WORD = /[\p{L}\p{M}]+/gu;
const NOON = 12;
const CENTURY = 2000;

export const toUtcDate = (time: number): string => new Date(time).toISOString().slice(0, LOCAL_DATE_LENGTH);

// ! As if it were in UTC: the clock changes of the user's own zone neither skip nor repeat an hour here.
export const readLocalDate = (localDate: string): number | null => {
  const time = Date.parse(`${localDate}Z`);

  // ! Some browsers read February 31 as March 3.
  return localDate.length === LOCAL_DATE_LENGTH && !Number.isNaN(time) && toUtcDate(time) === localDate
    ? time
    : null;
};

// ! The day chosen in the calendar, with the time already there.
export const toLocalDay = (day: number, localDate: string): string => {
  const midnight = toUtcDate(day);

  return readLocalDate(localDate) === null
    ? midnight
    : `${midnight.slice(0, -TIME_LENGTH)}${localDate.slice(-TIME_LENGTH)}`;
};

const createFormat = (dateLocale: string): Intl.DateTimeFormat => new Intl.DateTimeFormat(dateLocale, {
  // ! A cookie's date is Gregorian, whatever calendar the language counts in.
  calendar: 'gregory',
  day: '2-digit',
  hour: '2-digit',
  minute: '2-digit',
  month: '2-digit',
  numberingSystem: 'latn',
  second: '2-digit',
  timeZone: 'UTC',
  year: 'numeric',
});

// ! What is no date is shown as it was typed.
export const formatLocalDate = (localDate: string, dateLocale: string): string => {
  const time = readLocalDate(localDate);

  return time === null ? localDate : createFormat(dateLocale).format(time);
};

// ! Its day and month cannot be taken for one another.
const EXAMPLE = `${String(new Date().getFullYear() + 1)}-12-31T23:59:59`;

export const formatExampleDate = (dateLocale: string): string => formatLocalDate(EXAMPLE, dateLocale);

const toPlain = (text: string): string => text.normalize('NFKC').toLowerCase();
const listWords = (text: string): string[] => toPlain(text).match(WORD) ?? [];

const toHour = (typed: string, half: string, morning: string, evening: string): number | null => {
  const hour = Number(typed);
  const isMorning = half === morning || half === 'am';

  if (half === '') {
    return hour;
  }

  if ((!isMorning && half !== evening && half !== 'pm') || hour < 1 || hour > NOON) {
    return null;
  }

  return hour % NOON + (isMorning ? 0 : NOON);
};

// ! In the order of the locale, or the year first. Without a time, midnight; without its half of the day, 24 hours.
export const parseLocalDate = (typed: string, dateLocale: string): string | null => {
  const format = createFormat(dateLocale);
  const [
    morning,
    evening,
  ] = [
    1,
    NOON + 1,
  ].map((hour) => format.formatToParts(Date.UTC(CENTURY, 0, 1, hour)));
  const readHalf = (parts: Intl.DateTimeFormatPart[] = []): string =>
    listWords(parts.find(({
      type,
    }) => type === 'dayPeriod')?.value ?? '').join('');
  const parts = morning ?? [];
  const decoration = new Set([
    ISO_SEPARATOR,
    ...parts.filter(({
      type,
    }) => type === 'literal').flatMap(({
      value,
    }) => listWords(value)),
  ]);
  const order = ISO_START.test(typed)
    ? ISO_ORDER
    : parts.map(({
        type,
      }) => type).filter((type) => ISO_ORDER.includes(type));
  const numbers = toPlain(typed).match(/\d+/gu) ?? [];
  let fields: readonly string[] = order;

  if (numbers.length === DAY_FIELDS.length) {
    fields = order.filter((field) => DAY_FIELDS.includes(field));
  } else if (numbers.length === order.length - 1) {
    fields = order.filter((field) => field !== 'second');
  }

  if (numbers.length !== fields.length) {
    return null;
  }

  const values = new Map(fields.map((field, index) => [
    field,
    numbers[index] ?? '',
  ]));
  const half = listWords(typed).filter((word) => !decoration.has(word)).join('');
  const hour = toHour(values.get('hour') ?? '0', half, readHalf(morning), readHalf(evening));

  if (hour === null) {
    return null;
  }

  const year = values.get('year') ?? '';
  const read = (field: string): string => (values.get(field) ?? '').padStart(2, '0');
  const day = `${year.length <= 2 ? String(CENTURY + Number(year)) : year}-${read('month')}-${read('day')}`;
  const localDate = `${day}T${String(hour).padStart(2, '0')}:${read('minute')}:${read('second')}`;

  return readLocalDate(localDate) === null ? null : localDate;
};
