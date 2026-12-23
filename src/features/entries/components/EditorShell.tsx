import { Trash } from 'lucide-react';
import { type ReactNode, useState } from 'react';

import BottomBar from '$components/common/BottomBar';
import Button, { ButtonVariant } from '$components/common/Button';
import Notice, { NoticeTone } from '$components/common/Notice';
import PageContent, { PAGE_CONTENT_CLASS_NAME } from '$components/common/PageContent';
import { useTranslator } from '$i18n/translator';
import { cn } from '$lib/css.utils';

type EditorShellPropsType = {
  children: ReactNode;
  isGone: boolean;
  isInline: boolean;
  isNew: boolean;
  onCancel: () => void;
  onDelete?: () => void;
  onSave: () => Promise<void>;
};

const EditorShell = ({
  children,
  isGone,
  isInline,
  isNew,
  onCancel,
  onDelete,
  onSave,
}: EditorShellPropsType) => {
  const {
    text,
  } = useTranslator();
  const [
    isSaving,
    setIsSaving,
  ] = useState(false);
  let saveLabel = text(isNew ? 'action.add' : 'action.save');

  if (isSaving) {
    saveLabel = text('action.saving');
  }

  const fields = (
    <>
      {isGone && !isSaving && <Notice tone={NoticeTone.WARNING}>{text('list.gone')}</Notice>}
      {children}
    </>
  );

  const save = async (): Promise<void> => {
    setIsSaving(true);

    try {
      await onSave();
    } finally {
      setIsSaving(false);
    }
  };

  return (
    <form
      className={cn('flex flex-col', isInline ? 'border-b bg-background' : 'min-h-0 flex-1')}
      noValidate={true}
      onSubmit={(event) => {
        event.preventDefault();
        void save();
      }}
    >
      {isInline
        ? <div className={PAGE_CONTENT_CLASS_NAME}>{fields}</div>
        : <PageContent>{fields}</PageContent>}
      <BottomBar className={isInline ? 'sticky bottom-0 z-10 bg-background' : 'bg-card'}>
        {onDelete && (
          <Button className="mr-auto" icon={Trash} onClick={onDelete} variant={ButtonVariant.DANGER}>
            {text('action.delete')}
          </Button>
        )}
        <Button disabled={isSaving} onClick={onCancel} variant={ButtonVariant.OUTLINE}>{text('action.cancel')}</Button>
        <Button isPending={isSaving} type="submit" variant={ButtonVariant.PRIMARY}>{saveLabel}</Button>
      </BottomBar>
    </form>
  );
};

export default EditorShell;
