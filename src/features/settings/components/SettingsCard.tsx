import type { ReactNode } from 'react';

type SettingsCardPropsType = {
  children: ReactNode;
  text?: string;
  title: string;
};

const SettingsCard = ({
  children,
  text,
  title,
}: SettingsCardPropsType) => (
  <section className="grid content-start gap-4 rounded-sm border bg-card p-5">
    <div className="grid gap-1">
      <h2 className="text-base font-semibold">{title}</h2>
      {text !== undefined && <p className="text-[13px] text-muted-foreground">{text}</p>}
    </div>
    {children}
  </section>
);

export default SettingsCard;
