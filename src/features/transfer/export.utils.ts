import {
  formatCookiesJson,
  formatHeader,
  formatNetscape,
  formatSiteFile,
  formatStorageJson,
  formatStorageState,
} from '$lib/transfer/format-export.utils';
import {
  type ExportFormatType,
  type SiteDataType,
  TransferFormat,
} from '$lib/transfer/transfer.types';

export type DataAreaType = keyof SiteDataType;

// ! `undefined` is what was not read: it is no empty list.
export type ReadDataType = {
  [Area in DataAreaType]: SiteDataType[Area] | undefined;
};

export const FORMAT_AREAS: Readonly<Record<ExportFormatType, readonly DataAreaType[]>> = {
  [TransferFormat.JSON]: [
    'cookies',
    'localStorage',
    'sessionStorage',
  ],
  [TransferFormat.NETSCAPE]: [
    'cookies',
  ],
  [TransferFormat.HEADER]: [
    'cookies',
  ],
  [TransferFormat.STORAGE_STATE]: [
    'cookies',
    'localStorage',
  ],
};

export const buildExport = (
  data: ReadDataType,
  areas: readonly DataAreaType[],
  format: ExportFormatType,
  origin: string,
): string => {
  const pick = <Item>(area: DataAreaType, items: Item[] | undefined): Item[] => areas.includes(area) ? items ?? [] : [];
  const chosen: SiteDataType = {
    cookies: pick('cookies', data.cookies),
    localStorage: pick('localStorage', data.localStorage),
    sessionStorage: pick('sessionStorage', data.sessionStorage),
  };
  const [
    first,
    ...others
  ] = areas;

  switch (format) {
    case TransferFormat.HEADER: {
      return formatHeader(chosen.cookies, new URL(origin).hostname);
    }

    case TransferFormat.NETSCAPE: {
      return formatNetscape(chosen.cookies);
    }

    case TransferFormat.STORAGE_STATE: {
      return formatStorageState(origin, chosen);
    }

    case TransferFormat.JSON: {
      // ! Alone, the keys of a session storage would be read back into the local one.
      if (first === undefined || first === 'sessionStorage' || others.length > 0) {
        return formatSiteFile(origin, chosen);
      }

      return first === 'cookies' ? formatCookiesJson(chosen.cookies) : formatStorageJson(chosen[first]);
    }
  }
};

export const saveFile = (name: string, content: string, type: string): void => {
  const url = URL.createObjectURL(new Blob([
    content,
  ], {
    type,
  }));
  const link = document.createElement('a');

  link.href = url;
  link.download = name;
  link.click();
  URL.revokeObjectURL(url);
};
