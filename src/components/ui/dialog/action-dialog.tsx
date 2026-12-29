import { useRef, useState } from 'react';
import { FieldValues, UseFormReturn } from 'react-hook-form';
import { z } from 'zod';

import { Button, ButtonProps } from '@/components/ui/button';
import { Form } from '@/components/ui/form';
import { useNotifications } from '@/components/ui/notifications';

import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from './dialog';

type ActionDialogProps<
  Input extends FieldValues,
  Output extends FieldValues,
> = {
  label: string;
  title: string;
  description: string;
  submitLabel: string;
  variant?: ButtonProps['variant'];
  triggerVariant?: ButtonProps['variant'];
  schema: z.ZodType<Output, Input>;
  success: { title: string; message?: string };
  onSubmit: (values: Output) => Promise<unknown>;
  children: (form: UseFormReturn<Input, unknown, Output>) => React.ReactNode;
};

export const ActionDialog = <
  Input extends FieldValues,
  Output extends FieldValues,
>({
  label,
  title,
  description,
  submitLabel,
  variant = 'default',
  triggerVariant = variant === 'destructive' ? variant : 'outline',
  schema,
  success,
  onSubmit,
  children,
}: ActionDialogProps<Input, Output>) => {
  const [open, setOpen] = useState(false);
  const [pending, setPending] = useState(false);
  // The reason this is a ref is because a fast second click comes before the next render, and its error would hide the success.
  const isSending = useRef(false);

  const submit = async (values: Output) => {
    if (isSending.current) return;
    isSending.current = true;
    setPending(true);
    try {
      await onSubmit(values);
      setOpen(false);
      useNotifications.getState().addNotification({
        type: 'success',
        ...success,
      });
    } catch {
      // The reason the error is ignored is because api-client showed it already, and the open dialog keeps the text for another try.
    } finally {
      isSending.current = false;
      setPending(false);
    }
  };

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger asChild>
        <Button
          size="sm"
          variant={triggerVariant}
          className={triggerVariant === 'link' ? 'px-0' : undefined}
        >
          {label}
        </Button>
      </DialogTrigger>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>{title}</DialogTitle>
          <DialogDescription>{description}</DialogDescription>
        </DialogHeader>
        <Form schema={schema} onSubmit={submit}>
          {(form) => (
            <>
              {children(form)}
              <Button type="submit" variant={variant} isLoading={pending}>
                {submitLabel}
              </Button>
            </>
          )}
        </Form>
      </DialogContent>
    </Dialog>
  );
};
