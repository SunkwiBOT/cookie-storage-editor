import { ArrowLeft } from 'lucide-react';

import { useTranslator } from '$i18n/translator';

import CutText from './CutText';
import IconButton, { IconButtonTone } from './IconButton';

type PageHeadingPropsType = {
  onBack: () => void;
  title: string;
};

const PageHeading = ({
  onBack,
  title,
}: PageHeadingPropsType) => {
  const {
    text,
  } = useTranslator();

  return (
    <div className="flex items-center gap-1 border-b py-1.5 pr-3.5 pl-2">
      <IconButton icon={ArrowLeft} label={text('action.back')} onClick={onBack} tone={IconButtonTone.NEUTRAL} />
      <h1 className="min-w-0 text-[15px] font-semibold" tabIndex={-1}><CutText>{title}</CutText></h1>
    </div>
  );
};

export default PageHeading;
