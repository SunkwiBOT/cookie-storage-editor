// ! Letters that are not a plain one with an accent: Unicode does not take them apart.
const PLAIN_LETTERS: ReadonlyMap<string, string> = new Map([
  [
    'æ',
    'ae',
  ],
  [
    'đ',
    'd',
  ],
  [
    'ı',
    'i',
  ],
  [
    'ł',
    'l',
  ],
  [
    'ø',
    'o',
  ],
  [
    'œ',
    'oe',
  ],
  [
    'ß',
    'ss',
  ],
]);

export const toSearchable = (text: string): string => text
  .normalize('NFD')
  .replaceAll(/\p{M}/gu, '')
  .toLowerCase()
  .replaceAll(/[æđıłøœß]/gu, (letter) => PLAIN_LETTERS.get(letter) ?? letter);
