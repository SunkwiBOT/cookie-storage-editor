import { CalendarDays } from 'lucide-react';
import { Popover } from 'radix-ui';
import { type AriaAttributes, useState } from 'react';

import { INPUT_CLASS_NAME } from '$components/common/Field';
import IconButton, { IconButtonTone } from '$components/common/IconButton';
import { useTranslator } from '$i18n/translator';

import { DAY_MS } from '../calendar.utils';
import {
  formatExampleDate,
  formatLocalDate,
  parseLocalDate,
  readLocalDate,
  toLocalDay,
} from '../local-date.utils';
import Calendar from './Calendar';

type ExpiryFieldPropsType = Pick<AriaAttributes, 'aria-describedby' | 'aria-invalid'> & {
  id: string;
  isDisabled: boolean;
  // ! `YYYY-MM-DDTHH:mm:ss`, or what is typed while it is no date.
  localDate: string;
  onChange: (localDate: string) => void;
};

const ExpiryField = ({
  id,
  isDisabled,
  localDate,
  onChange,
  ...aria
}: ExpiryFieldPropsType) => {
  const {
    dateLocale,
    text,
  } = useTranslator();
  const [
    isOpen,
    setIsOpen,
  ] = useState(false);
  const [
    typed,
    setTyped,
  ] = useState<string | null>(null);
  const read = (value: string): string => parseLocalDate(value, dateLocale) ?? value;
  const time = readLocalDate(localDate);
  // ! Rewritten only once left: a date is complete long before it is typed whole.
  const shown = typed !== null && read(typed) === localDate ? typed : formatLocalDate(localDate, dateLocale);

  return (
    <Popover.Root onOpenChange={setIsOpen} open={isOpen && !isDisabled}>
      <Popover.Anchor className="relative">
        <input
          {...aria}
          autoComplete="off"
          className={`${INPUT_CLASS_NAME} pr-8`}
          disabled={isDisabled}
          id={id}
          onBlur={() => {
            setTyped(null);
          }}
          onChange={({
            target,
          }) => {
            setTyped(target.value);
            onChange(read(target.value));
          }}
          placeholder={isDisabled ? undefined : formatExampleDate(dateLocale)}
          spellCheck={false}
          value={isDisabled ? '' : shown}
        />
        <Popover.Trigger asChild={true}>
          <IconButton
            className="absolute top-0 right-0"
            disabled={isDisabled}
            icon={CalendarDays}
            label={text('field.expires.calendar')}
            tone={IconButtonTone.NEUTRAL}
          />
        </Popover.Trigger>
      </Popover.Anchor>
      <Popover.Portal>
        <Popover.Content
          align="end"
          aria-label={text('field.expires.calendar')}
          className="z-30 max-h-(--radix-popover-content-available-height) overflow-y-auto rounded-sm border border-border-strong bg-popover shadow-floating"
          collisionPadding={8}
          onOpenAutoFocus={(event) => {
            event.preventDefault();

            if (event.currentTarget instanceof HTMLElement) {
              event.currentTarget.querySelector<HTMLElement>('table [tabindex="0"]')?.focus();
            }
          }}
          sideOffset={4}
        >
          <Calendar
            chosen={time === null ? null : time - time % DAY_MS}
            onChoose={(day) => {
              setTyped(null);
              onChange(toLocalDay(day, localDate));
              setIsOpen(false);
            }}
          />
        </Popover.Content>
      </Popover.Portal>
    </Popover.Root>
  );
};

export default ExpiryField;
