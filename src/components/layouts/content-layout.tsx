import * as React from 'react';

import { Head } from '../seo';

type ContentLayoutProps = {
  children: React.ReactNode;
  title: string;
};

export const ContentLayout = ({ children, title }: ContentLayoutProps) => {
  return (
    <>
      <Head title={title} />
      <div className="sm:py-2">
        <div className="mx-auto max-w-7xl">
          <h1 className="text-2xl font-semibold text-foreground">{title}</h1>
        </div>
        <div className="mx-auto max-w-7xl px-4 pt-4">{children}</div>
      </div>
    </>
  );
};
