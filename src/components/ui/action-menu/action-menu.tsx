import { EllipsisVertical } from 'lucide-react';

import { cn } from '@/utils/cn';

import { Button } from '../button';
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from '../dropdown';

type Action = {
  name: string;
  icon: React.ElementType;
  isDanger?: boolean;
  onSelect: () => void;
};
type ActionMenuProps = { label: string; isBusy?: boolean; actions: Action[] };

export const ActionMenu = ({ label, isBusy, actions }: ActionMenuProps) => (
  <DropdownMenu>
    <DropdownMenuTrigger asChild>
      <Button size="icon" variant="ghost" isLoading={isBusy}>
        {!isBusy && <EllipsisVertical className="size-5" aria-hidden="true" />}
        <span className="sr-only">{label}</span>
      </Button>
    </DropdownMenuTrigger>
    <DropdownMenuContent align="end">
      {actions.map(({ name, icon: Icon, isDanger, onSelect }) => (
        <DropdownMenuItem
          key={name}
          onSelect={onSelect}
          className={cn(
            'min-h-11 gap-2 px-3',
            isDanger && 'text-destructive focus:text-destructive',
          )}
        >
          <Icon className="size-4" aria-hidden="true" />
          {name}
        </DropdownMenuItem>
      ))}
    </DropdownMenuContent>
  </DropdownMenu>
);
