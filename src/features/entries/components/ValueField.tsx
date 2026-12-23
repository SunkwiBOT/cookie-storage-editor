import { Eye } from 'lucide-react';
import {
  type ReactNode,
  useEffect,
  useState,
} from 'react';

import Button, { ButtonVariant } from '$components/common/Button';
import Field, {
  CODE_INPUT_CLASS_NAME,
  TEXT_AREA_CLASS_NAME,
  toLabelId,
} from '$components/common/Field';
import { useApp } from '$features/app/app.context';
import { useTranslator } from '$i18n/translator';

import {
  indentJson,
  MASK,
  parseToken,
  readJsonDraft,
  toValueDraft,
  type ValueDraftType,
} from '../value.utils';
import JsonCode from './JsonCode';

enum ValueMode {
  JSON = 'json',
  TEXT = 'text',
  TOKEN = 'token',
}

type ValueFieldPropsType = {
  draft: ValueDraftType;
  error: ReactNode;
  id: string;
  isNew: boolean;
  onChange: (change: ValueDraftType) => void;
  saved: string;
};

const ValueField = ({
  draft,
  error,
  id,
  isNew,
  onChange,
  saved,
}: ValueFieldPropsType) => {
  const {
    interfaceState: {
      areValuesMasked,
    },
  } = useApp();
  const {
    formatDate,
    rich,
    text,
  } = useTranslator();
  const [
    isRevealed,
    setIsRevealed,
  ] = useState(isNew);
  const [
    wasMasked,
    setWasMasked,
  ] = useState(areValuesMasked);
  const [
    isRaw,
    setIsRaw,
  ] = useState(false);
  const [
    openedAt,
  ] = useState(() => Date.now());

  if (areValuesMasked !== wasMasked) {
    setWasMasked(areValuesMasked);

    if (areValuesMasked) {
      setIsRevealed(false);
    }
  }

  useEffect(() => {
    if (isRevealed && !isNew) {
      document.querySelector<HTMLElement>(`#${id}`)?.focus();
    }
  }, [
    id,
    isNew,
    isRevealed,
  ]);

  const {
    value,
  } = draft;
  const token = parseToken(value);
  const json = draft.json ?? indentJson(value);

  if (areValuesMasked && !isRevealed) {
    return (
      <Field error={error} id={id} isReadOnly={true} label={text('field.value')}>
        <div
          aria-labelledby={toLabelId(id)}
          className={CODE_INPUT_CLASS_NAME}
          id={id}
          role="group"
          tabIndex={-1}
        >
          {MASK}
        </div>
        <Button
          className="justify-self-start"
          icon={Eye}
          onClick={() => {
            setIsRevealed(true);
          }}
          variant={ButtonVariant.OUTLINE}
        >
          {text('field.reveal')}
        </Button>
      </Field>
    );
  }

  let mode = ValueMode.TEXT;

  if (token && !isRaw) {
    mode = ValueMode.TOKEN;
  } else if (json !== null && !isRaw) {
    mode = ValueMode.JSON;
  }

  const show = (next: ValueMode): void => {
    setIsRaw(next === ValueMode.TEXT);

    if (draft.json !== null) {
      onChange(toValueDraft(value));
    }
  };

  const decodedMode = token ? ValueMode.TOKEN : ValueMode.JSON;
  const views = [
    {
      label: text('field.text'),
      view: ValueMode.TEXT,
    },
    {
      label: token ? 'JWT' : 'JSON',
      view: decodedMode,
    },
  ];
  const control = (token ?? json) !== null && (
    <span className="inline-flex overflow-hidden rounded-sm border border-border-strong">
      {views.map(({
        label,
        view,
      }) => (
        <button
          aria-pressed={mode === view}
          className="h-6.5 px-2.5 text-xs font-semibold text-muted-foreground hover:bg-hover focus-visible:-outline-offset-2 aria-pressed:bg-selected aria-pressed:text-foreground"
          key={view}
          onClick={() => {
            show(view);
          }}
          type="button"
        >
          {label}
        </button>
      ))}
    </span>
  );

  if (mode === ValueMode.TOKEN && token) {
    const {
      expiresAt,
      parts,
    } = token;

    return (
      <Field control={control} error={error} id={id} isReadOnly={true} label={text('field.value')}>
        <JsonCode
          id={id}
          label={{
            'aria-labelledby': toLabelId(id),
          }}
          source={parts.map((part) => indentJson(part) ?? part).join('\n')}
        />
        {expiresAt !== null && (
          <p className="text-[13px] text-muted-foreground">
            {rich(expiresAt > openedAt ? 'field.jwtExpires' : 'field.jwtExpired', {
              date: formatDate(expiresAt),
            })}
          </p>
        )}
      </Field>
    );
  }

  return (
    <Field control={control} error={error} id={id} label={text('field.value')}>
      <textarea
        aria-describedby={error === null ? undefined : `${id}-error`}
        aria-invalid={error === null ? undefined : true}
        className={`${TEXT_AREA_CLASS_NAME} min-h-22`}
        autoComplete="off"
        id={id}
        onChange={({
          target,
        }) => {
          if (mode === ValueMode.JSON) {
            onChange(readJsonDraft(target.value, saved));
          } else {
            setIsRaw(true);
            onChange(toValueDraft(target.value));
          }
        }}
        rows={mode === ValueMode.JSON ? 9 : 6}
        spellCheck={false}
        value={mode === ValueMode.JSON ? json ?? value : value}
      />
    </Field>
  );
};

export default ValueField;
