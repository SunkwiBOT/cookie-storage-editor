import type { ReactNode } from 'react';

import ScrollArea from './ScrollArea';

export const PAGE_CONTENT_CLASS_NAME = 'grid grid-cols-[minmax(0,1fr)] content-start gap-3.5 p-3.5';

type PageContentPropsType = {
  children: ReactNode;
};

const PageContent = ({
  children,
}: PageContentPropsType) => (
  <ScrollArea className="flex-1" contentClassName={PAGE_CONTENT_CLASS_NAME}>{children}</ScrollArea>
);

export default PageContent;
