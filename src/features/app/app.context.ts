import { createContext, use } from 'react';

import type { ConfirmationType } from '$components/common/ConfirmDialog';
import type { EngineType } from '$lib/engine/engine';
import type { InterfaceStateType, SettingsType } from '$lib/settings/settings';

export enum Surface {
  OPTIONS = 'options',
  PANEL = 'panel',
  POPUP = 'popup',
  TAB = 'tab',
}

export type AppContextType = {
  // ! Returns how to take the question back.
  confirm: (confirmation: ConfirmationType) => () => void;
  engine: EngineType;
  interfaceState: InterfaceStateType;
  settings: SettingsType;
  surface: Surface;
};

export const AppContext = createContext<AppContextType | null>(null);

export const useApp = (): AppContextType => {
  const context = use(AppContext);

  if (!context) {
    throw new Error('useApp is called outside AppRoot.');
  }

  return context;
};
