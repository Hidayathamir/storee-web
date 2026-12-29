import * as React from 'react';

import { Dialog, DialogContent, DialogTitle } from '@/components/ui/dialog';

type PhotoLinkProps = {
  src: string;
  title: string;
  label?: string;
  className?: string;
  children: React.ReactNode;
};

export const PhotoLink = ({
  src,
  title,
  label,
  className,
  children,
}: PhotoLinkProps) => {
  const [isOpen, setIsOpen] = React.useState(false);
  return (
    <>
      <a
        href={src}
        target="_blank"
        rel="noreferrer"
        aria-label={label}
        className={className}
        onClick={(event) => {
          // The reason these keys are respected is because they mean "open a new tab", and that must still work.
          if (event.metaKey || event.ctrlKey || event.shiftKey) return;
          event.preventDefault();
          setIsOpen(true);
        }}
      >
        {children}
      </a>
      <Dialog open={isOpen} onOpenChange={setIsOpen}>
        <DialogContent
          aria-describedby={undefined}
          className="w-[calc(100vw-2rem)] max-w-3xl rounded-lg p-4 pt-14"
        >
          <DialogTitle className="absolute left-4 top-5 max-w-[calc(100%-5rem)] truncate">
            {title}
          </DialogTitle>
          <img
            src={src}
            alt={title}
            className="mx-auto max-h-[75vh] max-w-full rounded object-contain"
          />
        </DialogContent>
      </Dialog>
    </>
  );
};
