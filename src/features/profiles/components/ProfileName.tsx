import { useState } from 'react';

import Button, { ButtonVariant } from '$components/common/Button';
import CutText from '$components/common/CutText';
import { INPUT_CLASS_NAME } from '$components/common/Field';
import { useTranslator } from '$i18n/translator';
import { cn } from '$lib/css.utils';

import { MAX_NAME_LENGTH } from '../profile.constants';

type ProfileNameFormPropsType = {
  name: string;
  onClose: () => void;
  onRename: (name: string) => Promise<boolean>;
};

const ProfileNameForm = ({
  name,
  onClose,
  onRename,
}: ProfileNameFormPropsType) => {
  const {
    text,
  } = useTranslator();
  const [
    typed,
    setTyped,
  ] = useState(name);
  const label = typed.trim();

  return (
    <form
      className="flex flex-wrap justify-end gap-2 pr-1.5"
      onKeyDown={(event) => {
        if (event.key === 'Escape') {
          event.preventDefault();
          onClose();
        }
      }}
      onSubmit={(event) => {
        event.preventDefault();

        void onRename(label).then((isRenamed) => {
          if (isRenamed) {
            onClose();
          }
        });
      }}
    >
      <input
        aria-label={text('profiles.name')}
        autoComplete="off"
        autoFocus={true}
        className={cn(INPUT_CLASS_NAME, 'w-auto min-w-40 flex-1')}
        maxLength={MAX_NAME_LENGTH}
        onChange={({
          target,
        }) => {
          setTyped(target.value);
        }}
        spellCheck={false}
        value={typed}
      />
      <Button onClick={onClose} variant={ButtonVariant.OUTLINE}>{text('action.cancel')}</Button>
      <Button disabled={label === ''} type="submit" variant={ButtonVariant.PRIMARY}>{text('action.save')}</Button>
    </form>
  );
};

type ProfileNamePropsType = ProfileNameFormPropsType & {
  isEditing: boolean;
  mark: string | null;
};

const ProfileName = ({
  isEditing,
  mark,
  name,
  onClose,
  onRename,
}: ProfileNamePropsType) => isEditing
  ? <ProfileNameForm name={name} onClose={onClose} onRename={onRename} />
  : (
      <div className="flex flex-wrap items-center gap-x-2 gap-y-1">
        <h2 className="min-w-0 font-semibold"><CutText>{name}</CutText></h2>
        {mark !== null && (
          <span className="shrink-0 rounded-sm bg-selected px-1.5 py-0.5 text-xs font-medium">{mark}</span>
        )}
      </div>
    );

export default ProfileName;
