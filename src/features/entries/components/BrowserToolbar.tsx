import {
  Download,
  Plus,
  Trash,
  Upload,
} from 'lucide-react';

import IconButton, { IconButtonTone } from '$components/common/IconButton';
import SearchField from '$components/common/SearchField';
import { useTranslator } from '$i18n/translator';

export type ToolbarActionsType = {
  onExport: () => void;
  onImport: () => void;
  onSearch: (query: string) => void;
  query: string;
};

type BrowserToolbarPropsType = ToolbarActionsType & {
  addLabel?: string;
  onAdd?: () => void;
  onClear?: () => void;
  searchLabel: string;
  searchPlaceholder: string;
  total: number;
};

const BrowserToolbar = ({
  addLabel,
  onAdd,
  onClear,
  onExport,
  onImport,
  onSearch,
  query,
  searchLabel,
  searchPlaceholder,
  total,
}: BrowserToolbarPropsType) => {
  const {
    text,
  } = useTranslator();

  return (
    <div className="flex items-center gap-0.5 border-b py-2.5 pr-2.5 pl-3.5">
      <SearchField label={searchLabel} onChange={onSearch} placeholder={searchPlaceholder} query={query} />
      {onAdd && addLabel !== undefined && (
        <IconButton icon={Plus} label={addLabel} onClick={onAdd} tone={IconButtonTone.NEUTRAL} />
      )}
      <IconButton icon={Upload} label={text('action.import')} onClick={onImport} tone={IconButtonTone.NEUTRAL} />
      <IconButton disabled={total === 0} icon={Download} label={text('action.export')} onClick={onExport} tone={IconButtonTone.NEUTRAL} />
      {onClear && (
        <IconButton disabled={total === 0} icon={Trash} label={text('action.deleteAll')} onClick={onClear} tone={IconButtonTone.DANGER} />
      )}
    </div>
  );
};

export default BrowserToolbar;
