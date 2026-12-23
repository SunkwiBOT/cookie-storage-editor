import { Check } from 'lucide-react';
import type { ComponentProps } from 'react';

type CheckboxPropsType = Omit<ComponentProps<'input'>, 'className' | 'type'>;

const Checkbox = (props: CheckboxPropsType) => (
  <span className="relative inline-grid size-4 shrink-0">
    <input
      {...props}
      className="peer size-4 appearance-none rounded-sm border border-input bg-field checked:border-primary-emphasis checked:bg-primary disabled:opacity-50 forced-colors:appearance-auto"
      type="checkbox"
    />
    <Check
      aria-hidden={true}
      className="pointer-events-none absolute top-0.5 left-0.5 size-3 stroke-[3.5] text-primary-foreground opacity-0 peer-checked:opacity-100 forced-colors:hidden"
    />
  </span>
);

export default Checkbox;
