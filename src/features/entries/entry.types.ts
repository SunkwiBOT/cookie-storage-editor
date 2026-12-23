import type { LockStatus } from '$lib/locks/locks';

export type EntryType = {
  detail?: string;
  id: string;
  isGone?: true;
  lock?: LockStatus;
  name: string;
  // ! The site a cookie is kept apart for, when it tells it from another one.
  partition?: string;
  value: string;
};

export const NEW_ENTRY = Symbol('new entry');
export type OpenEntryType = string | typeof NEW_ENTRY | null;

export enum EditorPlace {
  PAGE = 'page',
  PANE = 'pane',
  ROW = 'row',
}
