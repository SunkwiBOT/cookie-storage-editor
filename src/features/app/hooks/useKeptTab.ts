import { useEffect, useState } from 'react';

import useHandler from '$hooks/useHandler';
import type { TabTargetType } from '$lib/tab/tab';

import { useLeaveGuard } from '../leave-guard.context';

type KeptTabType = {
  isKept: boolean;
  tab: TabTargetType | null | undefined;
};

// ! Stays on the former tab while what is typed in it is not saved.
const useKeptTab = (
  current: TabTargetType | null | undefined,
  identify: (tab: TabTargetType | null | undefined) => string,
): KeptTabType => {
  const {
    isDirty,
    leave,
  } = useLeaveGuard();
  const [
    tab,
    setTab,
  ] = useState(current);
  const currentId = identify(current);
  const isKept = isDirty && currentId !== identify(tab);

  if (tab !== current && !isKept) {
    setTab(current);
  }

  const follow = useHandler(() => {
    setTab(current);
  });

  useEffect(() => isKept ? leave(follow) : undefined, [
    currentId,
    follow,
    isKept,
    leave,
  ]);

  return {
    isKept,
    tab,
  };
};

export default useKeptTab;
