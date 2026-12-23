import {
  Copy,
  Frame,
  Lock,
  LockKeyhole,
  Trash,
} from 'lucide-react';
import { memo, type ReactNode } from 'react';

import CutText from '$components/common/CutText';
import IconButton, { IconButtonTone } from '$components/common/IconButton';
import Tip from '$components/common/Tip';
import { useApp } from '$features/app/app.context';
import useReport from '$hooks/useReport';
import { type MessageKeyType, useTranslator } from '$i18n/translator';
import { LockStatus } from '$lib/locks/locks';

import type { EntryType } from '../entry.types';
import { MAX_PREVIEW_LENGTH } from '../entry.utils';
import { MASK } from '../value.utils';

const LOCK_HINTS: Readonly<Record<LockStatus, MessageKeyType>> = {
  [LockStatus.ACTIVE]: 'list.lockedHint',
  [LockStatus.PAUSED]: 'list.pausedHint',
  [LockStatus.UNREADABLE]: 'failure.undecryptable',
};

type EntryRowPropsType = {
  entry: EntryType;
  isOpen: boolean;
  isReachable: boolean;
  isUnfolding: boolean;
  onDelete: (id: string) => void;
  onOpen: (id: string) => void;
  onToggleLock?: (id: string) => void;
};

const EntryRow = memo(({
  entry,
  isOpen,
  isReachable,
  isUnfolding,
  onDelete,
  onOpen,
  onToggleLock,
}: EntryRowPropsType) => {
  const {
    interfaceState,
  } = useApp();
  const {
    rich,
    text,
  } = useTranslator();
  const {
    copy,
  } = useReport();
  const {
    detail,
    id,
    isGone,
    lock,
    name,
    partition,
    value,
  } = entry;
  const tabIndex = isReachable ? undefined : -1;
  let lockMark: ReactNode = null;

  if (lock) {
    const hint = text(LOCK_HINTS[lock]);

    lockMark = (
      <Tip content={hint}>
        <LockKeyhole
          aria-label={hint}
          className={`size-3.5 shrink-0 ${lock === LockStatus.ACTIVE ? 'text-primary-emphasis' : 'text-danger-foreground'}`}
          role="img"
        />
      </Tip>
    );
  }

  return (
    <div
      className="flex items-center border-b focus-within:bg-hover hover:bg-hover data-open:bg-selected"
      data-open={isOpen || undefined}
    >
      <button
        aria-current={!isUnfolding && isOpen ? true : undefined}
        aria-expanded={isUnfolding ? isOpen : undefined}
        className="grid min-w-0 flex-1 grid-cols-[minmax(0,2fr)_minmax(0,3fr)] items-center gap-3 py-1.5 pl-3.5 text-left focus-visible:-outline-offset-2"
        data-entry={id}
        onClick={() => {
          onOpen(id);
        }}
        tabIndex={tabIndex}
        type="button"
      >
        <span className="flex min-w-0 items-center gap-1.5 text-[13px]">
          <CutText className="font-semibold">{name}</CutText>
          {lockMark}
          {detail !== undefined && <CutText className="min-w-8 shrink-999 text-xs text-muted-foreground">{detail}</CutText>}
          {partition !== undefined && (
            <Tip
              content={rich('field.partition', {
                site: partition,
              })}
            >
              <span className="flex min-w-12 shrink-999 items-center gap-1 text-xs text-muted-foreground">
                <Frame aria-hidden={true} className="size-3 shrink-0" />
                <span className="truncate">{URL.parse(partition)?.host ?? partition}</span>
              </span>
            </Tip>
          )}
        </span>
        <span className="truncate font-mono text-[12.5px] text-muted-foreground">
          {interfaceState.areValuesMasked ? MASK : value.slice(0, MAX_PREVIEW_LENGTH)}
        </span>
      </button>
      <div className="flex pr-1.5">
        {onToggleLock && (
          <IconButton
            aria-pressed={lock !== undefined}
            className="size-7"
            disabled={isGone}
            icon={Lock}
            label={text(lock ? 'action.unlock' : 'action.lock')}
            onClick={() => {
              onToggleLock(id);
            }}
            tabIndex={tabIndex}
            target={name}
            tone={IconButtonTone.NEUTRAL}
          />
        )}
        <IconButton
          className="size-7"
          data-copies={true}
          icon={Copy}
          label={text('action.copyValue')}
          onClick={() => {
            void copy(value, 'toast.copied.title', rich('toast.copied.text', {
              name,
            }));
          }}
          tabIndex={tabIndex}
          target={name}
          tone={IconButtonTone.NEUTRAL}
        />
        <IconButton
          className="size-7"
          disabled={isGone}
          icon={Trash}
          label={text('action.delete')}
          onClick={() => {
            onDelete(id);
          }}
          tabIndex={tabIndex}
          target={name}
          tone={IconButtonTone.DANGER}
        />
      </div>
    </div>
  );
});

export default EntryRow;
