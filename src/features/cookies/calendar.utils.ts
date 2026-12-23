export const DAY_MS = 86_400_000;
export const WEEK_DAYS = 7;
const WEEKS = 6;
const LAST_DAY = Date.UTC(9999, 11, 31);
const MONDAY = 1;

// ! Firefox does not tell it. The regions that start on another day, from the data of Unicode.
const FIRST_DAYS = [
  {
    day: 0,
    regions: 'AG AS BD BR BS BT BU BW BZ CA CO DM DO ET GT GU HK HN ID IL IN IS JM JP KE KH KR LA MH MM MO MT MX MZ NI NP PA PE PH PK PR PT PY RH SA SG SV TH TT TW UM US VE VI WS YD YE ZA ZW',
  },
  {
    day: 5,
    regions: 'MV',
  },
  {
    day: 6,
    regions: 'AF BH DJ DZ EG IQ IR JO KW LY OM QA SD SY',
  },
];

// ! From 0, Sunday.
export const readFirstDay = (dateLocale: string): number => {
  const {
    region = '',
  } = new Intl.Locale(dateLocale).maximize();

  return FIRST_DAYS.find(({
    regions,
  }) => regions.split(' ').includes(region))?.day ?? MONDAY;
};

export const clampDay = (day: number): number => Math.min(day, LAST_DAY);

export const addMonths = (day: number, count: number): number => {
  const date = new Date(day);
  const month = date.getUTCMonth() + count;
  const last = new Date(Date.UTC(date.getUTCFullYear(), month + 1, 0)).getUTCDate();

  return clampDay(Date.UTC(date.getUTCFullYear(), month, Math.min(date.getUTCDate(), last)));
};

// ! From 0, the first day of the week.
export const toWeekDay = (day: number, firstDay: number): number =>
  (new Date(day).getUTCDay() + WEEK_DAYS - firstDay) % WEEK_DAYS;

// ! Always six weeks: the calendar keeps its height from one month to the next. `null` outside of the month.
export const listWeeks = (day: number, firstDay: number): (number | null)[][] => {
  const first = day - (new Date(day).getUTCDate() - 1) * DAY_MS;
  const start = first - toWeekDay(first, firstDay) * DAY_MS;

  return Array.from({
    length: WEEKS,
  }, (_, week) => Array.from({
    length: WEEK_DAYS,
  }, (__, index) => {
    const shown = start + (week * WEEK_DAYS + index) * DAY_MS;

    return new Date(shown).getUTCMonth() === new Date(day).getUTCMonth() ? shown : null;
  }));
};
