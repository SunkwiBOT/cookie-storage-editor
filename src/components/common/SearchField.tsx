import { Search, X } from 'lucide-react';
import { useRef } from 'react';

import { useTranslator } from '$i18n/translator';

import { INPUT_CLASS_NAME } from './Field';
import IconButton, { IconButtonTone } from './IconButton';

type SearchFieldPropsType = {
  // ! Of the option the arrows have reached, and of its list, when the search drives one.
  activeId?: string;
  label: string;
  listId?: string;
  onChange: (query: string) => void;
  placeholder: string;
  query: string;
};

const SearchField = ({
  activeId,
  label,
  listId,
  onChange,
  placeholder,
  query,
}: SearchFieldPropsType) => {
  const {
    text,
  } = useTranslator();
  const field = useRef<HTMLInputElement>(null);

  return (
    <div className="relative mr-1 min-w-0 flex-1">
      <Search aria-hidden={true} className="pointer-events-none absolute top-2 left-2.5 size-4 text-muted-foreground" />
      <input
        {...listId !== undefined && {
          'aria-activedescendant': activeId,
          'aria-autocomplete': 'list',
          'aria-controls': listId,
          'aria-expanded': true,
          'role': 'combobox',
        }}
        aria-label={label}
        autoComplete="off"
        className={`${INPUT_CLASS_NAME} px-8 [&::-webkit-search-cancel-button]:hidden`}
        onChange={(event) => {
          onChange(event.target.value);
        }}
        placeholder={placeholder}
        ref={field}
        spellCheck={false}
        type="search"
        value={query}
      />
      {query !== '' && (
        <IconButton
          className="absolute top-0 right-0"
          icon={X}
          label={text('search.clear')}
          onClick={() => {
            onChange('');
            field.current?.focus();
          }}
          tabIndex={-1}
          tone={IconButtonTone.NEUTRAL}
        />
      )}
    </div>
  );
};

export default SearchField;
