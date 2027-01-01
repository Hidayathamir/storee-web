import { Info, CircleAlert, CircleX, CircleCheck } from 'lucide-react';
import { useEffect } from 'react';

const icons = {
  info: <Info className="size-6 text-primary" aria-hidden="true" />,
  success: <CircleCheck className="size-6 text-green-500" aria-hidden="true" />,
  warning: (
    <CircleAlert className="size-6 text-yellow-500" aria-hidden="true" />
  ),
  error: <CircleX className="size-6 text-destructive" aria-hidden="true" />,
};

export type NotificationProps = {
  notification: {
    id: string;
    type: keyof typeof icons;
    title: string;
    message?: string;
    action?: { text: string; onClick: () => void };
  };
  onDismiss: (id: string) => void;
};

export const Notification = ({
  notification: { id, type, title, message, action },
  onDismiss,
}: NotificationProps) => {
  // The reason errors and warnings stay is because the user must have the time to read what they need to change.
  useEffect(() => {
    if (type !== 'success' && type !== 'info') return;
    const timer = setTimeout(() => onDismiss(id), 5000);
    return () => clearTimeout(timer);
  }, [id, type, onDismiss]);

  return (
    <div className="flex w-full flex-col items-center space-y-4 sm:items-end">
      <div className="pointer-events-auto w-full max-w-sm overflow-hidden rounded-lg bg-card shadow-lg ring-1 ring-black/5">
        <div
          className="py-1.5 pl-3 pr-1.5 sm:p-4"
          role="alert"
          aria-label={title}
        >
          <div className="flex items-center sm:items-start">
            <div className="shrink-0">{icons[type]}</div>
            <div className="ml-3 w-0 flex-1 sm:pt-0.5">
              <p className="text-sm font-medium text-foreground">{title}</p>
              {message && (
                <p className="text-sm text-muted-foreground sm:mt-1">
                  {message}
                </p>
              )}
              {action && (
                <button
                  type="button"
                  className="inline-flex min-h-11 items-center text-sm font-medium text-primary underline underline-offset-4 hover:no-underline"
                  onClick={() => {
                    action.onClick();
                    onDismiss(id);
                  }}
                >
                  {action.text}
                </button>
              )}
            </div>
            <div className="ml-2 flex shrink-0 sm:ml-4">
              <button
                className="inline-flex size-11 items-center justify-center rounded-md bg-card text-muted-foreground hover:text-muted-foreground focus:outline-none focus:ring-2 focus:ring-ring focus:ring-offset-2"
                onClick={() => {
                  onDismiss(id);
                }}
              >
                <span className="sr-only">Close</span>
                <CircleX className="size-5" aria-hidden="true" />
              </button>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
