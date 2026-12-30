import * as React from 'react';

type ListProps = { label?: string; children: React.ReactNode };

export const List = ({ label, children }: ListProps) => (
  <ul
    aria-label={label}
    className="divide-y rounded-lg border bg-card empty:hidden"
  >
    {children}
  </ul>
);

type ListRowProps = {
  media?: React.ReactNode;
  title: React.ReactNode;
  badge?: React.ReactNode;
  actions?: React.ReactNode;
  children?: React.ReactNode;
  // The reason this part is separate is because it needs the full width, below the picture and the actions.
  details?: React.ReactNode;
};

export const ListRow = ({
  media,
  title,
  badge,
  actions,
  children,
  details,
}: ListRowProps) => (
  <li className="p-3 text-sm sm:p-4">
    <div className="flex items-start gap-3">
      {media}
      <div className="flex min-w-0 flex-1 flex-wrap items-start gap-x-3 gap-y-2">
        <div className="min-w-0 flex-1 basis-44 space-y-1">
          <div className="flex flex-wrap items-center gap-x-2 gap-y-1">
            <p className="min-w-0 break-words font-semibold">{title}</p>
            {badge}
          </div>
          {children}
        </div>
        {actions && <div className="flex flex-wrap gap-2">{actions}</div>}
      </div>
    </div>
    {details}
  </li>
);
