import type { ReactNode } from 'react';

type OptionCardPropsType = {
  isChecked: boolean;
  name: string;
  onSelect: () => void;
  text?: ReactNode;
  title: string;
};

const OptionCard = ({
  isChecked,
  name,
  onSelect,
  text,
  title,
}: OptionCardPropsType) => (
  <label className="grid grid-cols-[1rem_1fr] gap-x-2.5 rounded-sm border border-border-strong px-3 py-2.5 text-[13px] hover:bg-hover has-checked:border-primary-emphasis has-checked:bg-selected">
    <input
      checked={isChecked}
      className="mt-0.5 size-4 appearance-none rounded-full border border-input bg-field checked:border-5 checked:border-primary-emphasis forced-colors:appearance-auto"
      name={name}
      onChange={onSelect}
      type="radio"
    />
    <span className="font-semibold wrap-anywhere">{title}</span>
    {text !== undefined && <span className="col-start-2 text-xs text-muted-foreground">{text}</span>}
  </label>
);

export default OptionCard;
