import {
  createContext,
  use,
  useEffect,
} from 'react';

import useHandler from '$hooks/useHandler';

type LeaveGuardType = {
  isDirty: boolean;
  // ! Returns how to take the question back.
  leave: (action: () => void) => () => void;
  setDiscard: (discard: (() => void) | null) => void;
};

export const LeaveGuardContext = createContext<LeaveGuardType | null>(null);

export const useLeaveGuard = (): LeaveGuardType => {
  const guard = use(LeaveGuardContext);

  if (!guard) {
    throw new Error('useLeaveGuard is called outside LeaveGuard.');
  }

  return guard;
};

export const useDirtyFlag = (isDirty: boolean, discard: () => void): void => {
  const {
    setDiscard,
  } = useLeaveGuard();
  const drop = useHandler(discard);

  useEffect(() => {
    setDiscard(isDirty ? drop : null);

    return () => {
      setDiscard(null);
    };
  }, [
    drop,
    isDirty,
    setDiscard,
  ]);
};
