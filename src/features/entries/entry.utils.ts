import type { EntryType } from './entry.types';

export const MAX_PREVIEW_LENGTH = 200;

export const matchesQuery = ({
  name,
  value,
}: Pick<EntryType, 'name' | 'value'>, query: string): boolean => {
  const wanted = query.toLowerCase();

  return name.toLowerCase().includes(wanted) || value.toLowerCase().includes(wanted);
};
