import type { ReactNode } from 'react';

import ErrorText from './ErrorText';

export const INPUT_CLASS_NAME = 'w-full min-h-8 rounded-sm border border-input bg-field px-2.5 py-1 text-[13px] text-foreground placeholder:text-muted-foreground focus:outline-2 focus:-outline-offset-1 focus:outline-ring disabled:opacity-50 aria-invalid:border-danger-foreground';
export const CODE_INPUT_CLASS_NAME = `${INPUT_CLASS_NAME} font-mono text-[12.5px]`;

// ! It grows with its content, up to a limit. A browser without `field-sizing` keeps the height of its `rows`.
export const TEXT_AREA_CLASS_NAME = `${CODE_INPUT_CLASS_NAME} block max-h-80 resize-none field-sizing-content leading-4.75 wrap-anywhere`;

export const toLabelId = (id: string): string => `${id}-label`;

type FieldPropsType = {
  children: ReactNode;
  control?: ReactNode;
  error: ReactNode;
  id: string;
  // ! What it names is no form control, and takes `toLabelId(id)` as its `aria-labelledby`.
  isReadOnly?: true;
  label: string;
};

// ! The control takes the same `id`, and `${id}-error` as its `aria-describedby`.
const Field = ({
  children,
  control,
  error,
  id,
  isReadOnly,
  label,
}: FieldPropsType) => (
  <div className="grid min-w-0 scroll-my-6 grid-cols-[minmax(0,1fr)] content-start gap-1.5" data-field={true}>
    <div className="flex items-center justify-between text-[13px] font-medium">
      {isReadOnly
        ? <span id={toLabelId(id)}>{label}</span>
        : <label htmlFor={id} id={toLabelId(id)}>{label}</label>}
      {control}
    </div>
    {children}
    {error !== null && <ErrorText id={`${id}-error`}>{error}</ErrorText>}
  </div>
);

export default Field;
