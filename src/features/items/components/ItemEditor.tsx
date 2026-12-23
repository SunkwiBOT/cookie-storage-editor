import { useState } from 'react';

import Field, { CODE_INPUT_CLASS_NAME } from '$components/common/Field';
import { useDirtyFlag } from '$features/app/leave-guard.context';
import EditorShell from '$features/entries/components/EditorShell';
import ValueField from '$features/entries/components/ValueField';
import {
  hasJsonError,
  toValueDraft,
  type ValueDraftType,
} from '$features/entries/value.utils';
import useDraft, { type DraftStoreType } from '$hooks/useDraft';
import useFieldReveal from '$hooks/useFieldReveal';
import { useTranslator } from '$i18n/translator';
import type { StorageItemType } from '$lib/transfer/transfer.types';

export type ItemDraftType = {
  key: string;
  value: ValueDraftType;
};

const toSaved = ({
  key,
  value,
}: ItemDraftType): StorageItemType => ({
  key,
  value: value.value,
});

const KEY_ID = 'name';
const VALUE_ID = 'value';

type ItemEditorPropsType = {
  isGone: boolean;
  isInline: boolean;
  isNew: boolean;
  item: StorageItemType;
  onCancel: () => void;
  onDelete?: () => void;
  onSave: (item: StorageItemType) => Promise<void>;
  store: DraftStoreType<ItemDraftType>;
};

const ItemEditor = ({
  isGone,
  isInline,
  isNew,
  item,
  onCancel,
  onDelete,
  onSave,
  store,
}: ItemEditorPropsType) => {
  const {
    text,
  } = useTranslator();
  const {
    change,
    discard,
    draft,
    isDirty,
  } = useDraft({
    key: item.key,
    value: toValueDraft(item.value),
  }, store, toSaved);
  const [
    isSubmitted,
    setIsSubmitted,
  ] = useState(false);
  const isKeyMissing = draft.key === '' && item.key !== '';
  const isNewKeyMissing = isNew && draft.key === '';
  const hasKeyError = isSubmitted && (isKeyMissing || isNewKeyMissing);
  const hasValueError = isSubmitted && hasJsonError(draft.value);

  const revealField = useFieldReveal();

  useDirtyFlag(isDirty, discard);

  const save = async (): Promise<void> => {
    setIsSubmitted(true);

    if (isKeyMissing || isNewKeyMissing) {
      revealField(KEY_ID);
    } else if (hasJsonError(draft.value)) {
      revealField(VALUE_ID);
    } else {
      await onSave(toSaved(draft));
    }
  };

  return (
    <EditorShell
      isGone={isGone}
      isInline={isInline}
      isNew={isNew}
      onCancel={onCancel}
      onDelete={onDelete}
      onSave={save}
    >
      <Field error={hasKeyError ? text('issue.missing-key') : null} id={KEY_ID} label={text('field.key')}>
        <input
          aria-describedby={hasKeyError ? `${KEY_ID}-error` : undefined}
          aria-invalid={hasKeyError ? true : undefined}
          autoComplete="off"
          autoFocus={isNew}
          className={CODE_INPUT_CLASS_NAME}
          id={KEY_ID}
          onChange={({
            target,
          }) => {
            change({
              key: target.value,
            });
          }}
          spellCheck={false}
          value={draft.key}
        />
      </Field>
      <ValueField
        draft={draft.value}
        error={hasValueError ? text('issue.invalid-json') : null}
        id={VALUE_ID}
        isNew={isNew}
        onChange={(value) => {
          change({
            value,
          });
        }}
        saved={item.value}
      />
    </EditorShell>
  );
};

export default ItemEditor;
