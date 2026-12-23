import {
  useDeferredValue,
  useMemo,
  useState,
} from 'react';

import type { SiteType } from '$lib/site/site.utils';
import {
  type ImportSourceType,
  listForeignHosts,
  listImportSources,
  moveImport,
} from '$lib/transfer/move-import.utils';
import { parseImport } from '$lib/transfer/parse-import.utils';
import type { ImportResultType } from '$lib/transfer/transfer.types';

export type ImportSourceStateType = {
  clear: () => void;
  // ! The content of a file is not shown: a large one would freeze the window.
  fileName: string | null;
  foreignHosts: string[];
  isMoving: boolean;
  parsed: ImportResultType | null;
  readFile: (file: File) => Promise<void>;
  setIsMoving: (isMoving: boolean) => void;
  setSource: (source: string) => void;
  setSourceId: (id: string) => void;
  source: string;
  sourceId: string | undefined;
  sources: ImportSourceType[];
};

const useImportSource = (site: SiteType | null): ImportSourceStateType => {
  const [
    source,
    setSource,
  ] = useState('');
  const [
    fileName,
    setFileName,
  ] = useState<string | null>(null);
  const [
    isMoving,
    setIsMoving,
  ] = useState(false);
  const [
    sourceId,
    setSourceId,
  ] = useState<string | null>(null);
  const deferredSource = useDeferredValue(source);
  const read = useMemo(() => deferredSource.trim() === '' ? null : parseImport(deferredSource), [
    deferredSource,
  ]);
  const sources = useMemo(() => read && site ? listImportSources(read, site) : [], [
    read,
    site,
  ]);
  const chosen = sources.find(({
    id,
  }) => id === sourceId) ?? sources[0];
  const parsed = useMemo(() => read && site && chosen && isMoving ? moveImport(read, chosen, site) : read, [
    chosen,
    isMoving,
    read,
    site,
  ]);

  const foreignHosts = useMemo(() => parsed && site ? listForeignHosts(parsed, site) : [], [
    parsed,
    site,
  ]);

  return {
    clear: () => {
      setSource('');
      setFileName(null);
    },
    fileName,
    foreignHosts,
    isMoving: isMoving && chosen !== undefined,
    parsed,
    readFile: async (file) => {
      setSource(await file.text());
      setFileName(file.name);
    },
    setIsMoving,
    setSource,
    setSourceId,
    source,
    sourceId: chosen?.id,
    sources,
  };
};

export default useImportSource;
