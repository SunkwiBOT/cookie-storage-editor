import { Check, ChevronDown } from 'lucide-react';
import { Popover } from 'radix-ui';
import {
  type ComponentProps,
  type KeyboardEvent,
  useEffect,
  useRef,
  useState,
} from 'react';

import { cn } from '$lib/css.utils';
import { toSearchable } from '$lib/search.utils';

import { INPUT_CLASS_NAME, toLabelId } from './Field';
import ScrollArea from './ScrollArea';
import SearchField from './SearchField';

const TYPING_PAUSE_MS = 700;
const PAGE_LENGTH = 10;
const OPENING_KEYS: ReadonlySet<string> = new Set([
  ' ',
  'ArrowDown',
  'ArrowUp',
  'Enter',
]);

export type SelectOptionType<Value> = {
  label: string;
  // ! Of the label, when it is not written in the language of the page.
  language?: string;
  // ! What else the search finds it by.
  otherNames?: readonly string[];
  value: Value;
};

type SelectFieldPropsType<Value> = Omit<
  ComponentProps<'button'>,
  'aria-labelledby' | 'children' | 'className' | 'id' | 'onChange' | 'onKeyDown' | 'onKeyUp' | 'role' | 'type' | 'value'
> & {
  id: string;
  onChange: (value: Value) => void;
  options: readonly SelectOptionType<Value>[];
  // ! For a list too long to be seen at once.
  search?: {
    label: string;
    noResult: string;
  };
  value: Value;
};

// ! Goes in a `Field`, which gives it its label.
const SelectField = <Value extends string | null>({
  id,
  onChange,
  options,
  search,
  value,
  ...props
}: SelectFieldPropsType<Value>) => {
  const [
    isOpen,
    setIsOpen,
  ] = useState(false);
  const [
    query,
    setQuery,
  ] = useState('');
  const [
    active,
    setActive,
  ] = useState({
    index: 0,
    isFromKeyboard: false,
  });
  const [
    list,
    setList,
  ] = useState<HTMLUListElement | null>(null);
  const trigger = useRef<HTMLButtonElement>(null);
  const area = useRef<HTMLDivElement>(null);
  const isLeaving = useRef(false);
  const typed = useRef({
    at: 0,
    text: '',
  });
  const listId = `${id}-list`;
  const wanted = toSearchable(query.trim());
  const shown = options.filter(({
    label,
    otherNames = [],
  }) => [
    label,
    ...otherNames,
  ].some((name) => toSearchable(name).includes(wanted)));
  const chosenIndex = options.findIndex((option) => option.value === value);
  const toOptionId = (index: number): string => `${id}-option-${String(index)}`;

  useEffect(() => {
    list?.children[active.index]?.scrollIntoView({
      block: 'nearest',
    });
  }, [
    active,
    list,
  ]);

  // ! The list is as tall as its options until it is placed: only then can it scroll.
  useEffect(() => {
    if (!list || !area.current) {
      return undefined;
    }

    const observer = new ResizeObserver(() => {
      list.querySelector('[data-active]')?.scrollIntoView({
        block: 'center',
      });
    });

    observer.observe(area.current);

    return () => {
      observer.disconnect();
    };
  }, [
    list,
  ]);

  const show = (next: boolean): void => {
    typed.current.text = '';
    setIsOpen(next);
    setQuery('');
    setActive({
      index: Math.max(0, chosenIndex),
      isFromKeyboard: false,
    });
  };

  const choose = (option: SelectOptionType<Value> | undefined): void => {
    if (option && option.value !== value) {
      onChange(option.value);
    }
  };

  const activate = (index: number): void => {
    setActive({
      index: Math.min(Math.max(index, 0), shown.length - 1),
      isFromKeyboard: true,
    });
  };

  // ! As in a native list: the letters typed without a pause are one word, and the same letter goes to the next match.
  const findTyped = (event: KeyboardEvent, from: number): number => {
    if (event.key.length !== 1 || event.altKey || event.ctrlKey || event.metaKey) {
      return -1;
    }

    const letter = toSearchable(event.key);
    const word = event.timeStamp - typed.current.at < TYPING_PAUSE_MS ? typed.current.text : '';

    if (letter === ' ' && word === '') {
      return -1;
    }

    const text = `${word}${letter}`;
    const isRepeated = [
      ...text,
    ].every((other) => other === letter);
    const start = isRepeated ? from + 1 : from;

    typed.current = {
      at: event.timeStamp,
      text,
    };

    const found = options.findIndex((_, step) =>
      toSearchable(options[(start + step) % options.length]?.label ?? '').startsWith(isRepeated ? letter : text));

    return found === -1 ? -1 : (start + found) % options.length;
  };

  const onClosedKey = (event: KeyboardEvent): void => {
    if (OPENING_KEYS.has(event.key)) {
      event.preventDefault();
      show(true);
    } else if (!search) {
      const found = findTyped(event, chosenIndex);

      if (found !== -1) {
        event.preventDefault();
        choose(options[found]);
      }
    }
  };

  const onOpenKey = (event: KeyboardEvent): void => {
    if (event.nativeEvent.isComposing) {
      return;
    }

    const moves = new Map([
      [
        'ArrowDown',
        active.index + 1,
      ],
      [
        'ArrowUp',
        active.index - 1,
      ],
      [
        'PageDown',
        active.index + PAGE_LENGTH,
      ],
      [
        'PageUp',
        active.index - PAGE_LENGTH,
      ],
      // ! In a search, these two move in the text.
      ...search
        ? []
        : [
            [
              'Home',
              0,
            ],
            [
              'End',
              shown.length - 1,
            ],
          ] as const,
    ]);
    const next = moves.get(event.key) ?? (search ? -1 : findTyped(event, active.index));

    if (moves.has(event.key) || next !== -1) {
      event.preventDefault();

      if (moves.has(event.key)) {
        typed.current.text = '';
      }

      activate(next);
    } else if (event.key === 'Enter' || (event.key === ' ' && !search)) {
      event.preventDefault();

      if (shown.length > 0) {
        choose(shown[active.index]);
        show(false);
      }
    } else if (event.key === 'Tab') {
      // ! From the field, the browser then goes to the next control, or the previous one.
      event.stopPropagation();
      isLeaving.current = true;
      trigger.current?.focus();
      choose(search ? undefined : shown[active.index]);
      show(false);
    }
  };

  const activeId = shown.length > 0 ? toOptionId(active.index) : undefined;

  return (
    <Popover.Root onOpenChange={show} open={isOpen}>
      <Popover.Trigger
        {...props}
        aria-activedescendant={isOpen && !search ? activeId : undefined}
        aria-controls={isOpen ? listId : undefined}
        aria-haspopup={search ? 'dialog' : 'listbox'}
        aria-labelledby={toLabelId(id)}
        className={cn(INPUT_CLASS_NAME, 'flex items-center justify-between gap-2 text-left')}
        id={id}
        onKeyDown={isOpen ? onOpenKey : onClosedKey}
        onKeyUp={(event) => {
          // ! The space bar has done its work: Firefox would still take it for a click.
          if (event.key === ' ') {
            event.preventDefault();
          }
        }}
        ref={trigger}
        role="combobox"
      >
        <span className="truncate" lang={options[chosenIndex]?.language}>{options[chosenIndex]?.label}</span>
        <ChevronDown aria-hidden={true} className="size-4 shrink-0 text-muted-foreground" />
      </Popover.Trigger>
      <Popover.Portal>
        <Popover.Content
          align="start"
          aria-labelledby={search ? toLabelId(id) : undefined}
          className="z-30 flex max-h-[min(20rem,var(--radix-popover-content-available-height))] w-(--radix-popover-trigger-width) flex-col rounded-sm border border-border-strong bg-popover shadow-floating"
          collisionPadding={8}
          onCloseAutoFocus={(event) => {
            // ! Without a search, the focus never leaves the field.
            if (!search || isLeaving.current) {
              event.preventDefault();
            }

            isLeaving.current = false;
          }}
          onKeyDown={onOpenKey}
          onOpenAutoFocus={(event) => {
            if (!search) {
              event.preventDefault();
            }
          }}
          role={search ? 'dialog' : undefined}
          sideOffset={4}
        >
          {search && (
            <div className="flex border-b p-2">
              <SearchField
                activeId={activeId}
                label={search.label}
                listId={listId}
                onChange={(next) => {
                  setQuery(next);
                  setActive({
                    index: next.trim() === '' ? Math.max(0, chosenIndex) : 0,
                    isFromKeyboard: true,
                  });
                }}
                placeholder={search.label}
                query={query}
              />
            </div>
          )}
          <ScrollArea areaRef={area} className="min-h-0 flex-1" contentClassName="py-1" hasAutoScrollbar={true}>
            <ul
              aria-labelledby={toLabelId(id)}
              id={listId}
              onMouseDown={(event) => {
                event.preventDefault();
              }}
              ref={setList}
              role="listbox"
            >
              {shown.map((option, index) => (
                <li
                  aria-selected={option.value === value}
                  className={cn(
                    'flex min-h-8 cursor-pointer items-center justify-between gap-2 px-3 py-1.5 text-[13px] select-none',
                    index === active.index && 'bg-hover',
                    index === active.index && active.isFromKeyboard && 'outline-2 -outline-offset-2 outline-ring',
                    option.value === value && 'bg-selected',
                  )}
                  data-active={index === active.index ? true : undefined}
                  id={toOptionId(index)}
                  key={option.value}
                  lang={option.language}
                  onClick={() => {
                    choose(option);
                    show(false);
                  }}
                  onPointerMove={() => {
                    if (index !== active.index) {
                      setActive({
                        index,
                        isFromKeyboard: false,
                      });
                    }
                  }}
                  role="option"
                >
                  <span className="min-w-0 wrap-anywhere">{option.label}</span>
                  {option.value === value && <Check aria-hidden={true} className="size-4 shrink-0" />}
                </li>
              ))}
            </ul>
            {search && shown.length === 0 && (
              <p className="px-3 py-1.5 text-[13px] text-muted-foreground" role="status">{search.noResult}</p>
            )}
          </ScrollArea>
        </Popover.Content>
      </Popover.Portal>
    </Popover.Root>
  );
};

export default SelectField;
