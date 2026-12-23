import type { LucideIcon } from 'lucide-react';
import type { ReactNode } from 'react';

type EmptyStatePropsType = {
  children?: ReactNode;
  icon: LucideIcon;
  text: ReactNode;
  title: string;
};

const EmptyState = ({
  children,
  icon: Icon,
  text,
  title,
}: EmptyStatePropsType) => (
  <div className="m-3.5 grid justify-items-center gap-2.5 rounded-sm border border-dashed border-border-strong px-5 py-8 text-center text-muted-foreground">
    <Icon aria-hidden={true} className="size-5.5" />
    <h2 className="font-semibold text-foreground">{title}</h2>
    <p className="text-pretty wrap-anywhere">{text}</p>
    {children}
  </div>
);

export default EmptyState;
