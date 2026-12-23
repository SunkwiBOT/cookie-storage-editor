import {
  type ReactNode,
  useCallback,
  useMemo,
  useRef,
  useState,
} from 'react';

import { useTranslator } from '$i18n/translator';

import { useApp } from '../app.context';
import { LeaveGuardContext } from '../leave-guard.context';

type LeaveGuardPropsType = {
  children: ReactNode;
};

const LeaveGuard = ({
  children,
}: LeaveGuardPropsType) => {
  const {
    confirm,
  } = useApp();
  const {
    text,
  } = useTranslator();
  const latest = useRef<(() => void) | null>(null);
  const [
    isDirty,
    setIsDirty,
  ] = useState(false);

  const setDiscard = useCallback((discard: (() => void) | null): void => {
    latest.current = discard;
    setIsDirty(discard !== null);
  }, []);

  const leave = useCallback((action: () => void): () => void => {
    if (!latest.current) {
      action();

      return () => undefined;
    }

    return confirm({
      description: text('dialog.discard.text'),
      label: text('action.discard'),
      pendingLabel: text('action.discard'),
      run: () => {
        latest.current?.();
        latest.current = null;
        action();

        return Promise.resolve(true);
      },
      title: text('dialog.discard.title'),
    });
  }, [
    confirm,
    text,
  ]);

  const guard = useMemo(() => ({
    isDirty,
    leave,
    setDiscard,
  }), [
    isDirty,
    leave,
    setDiscard,
  ]);

  return <LeaveGuardContext value={guard}>{children}</LeaveGuardContext>;
};

export default LeaveGuard;
