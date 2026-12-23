import { storage } from 'wxt/utils/storage';

import type { LocaleType } from '$i18n/locales.constants';
import { type ExportFormatType, TransferFormat } from '$lib/transfer/transfer.types';

export enum LayoutSetting {
  LIST = 'list',
  PANES = 'panes',
}

export enum OpenSetting {
  PANEL = 'panel',
  POPUP = 'popup',
}

export enum ThemeSetting {
  DARK = 'dark',
  LIGHT = 'light',
  SYSTEM = 'system',
}

export type SettingsType = {
  // ! `null` follows the browser.
  language: LocaleType | null;
  layout: LayoutSetting;
  open: OpenSetting;
  theme: ThemeSetting;
};

export const settingsItem = storage.defineItem<SettingsType>('local:settings', {
  fallback: {
    language: null,
    layout: LayoutSetting.LIST,
    open: OpenSetting.POPUP,
    theme: ThemeSetting.SYSTEM,
  },
});

export type InterfaceStateType = {
  areValuesMasked: boolean;
  exportFormat: ExportFormatType;
};

export const interfaceStateItem = storage.defineItem<InterfaceStateType>('local:interface-state', {
  fallback: {
    areValuesMasked: false,
    exportFormat: TransferFormat.JSON,
  },
});
