import { useState } from 'react';
import { z } from 'zod';

import { Button } from '@/components/ui/button';
import { Form, Input } from '@/components/ui/form';
import { useShipOrder } from '@/features/seller/api/ship-follow';

const trackingSchema = z.object({
  courier: z.string().max(100).optional(),
  service: z.string().max(100).optional(),
  tracking_number: z.string().min(1, 'Required').max(255),
});
const shipmentSchema = trackingSchema.extend({
  courier: z.string().min(1, 'Required').max(100),
});

// The reason the courier can be missing is because orders from before shipping costs have none, so the seller names it.
export const ShipOrderForm = ({
  orderId,
  courier,
}: {
  orderId: number;
  courier?: string;
}) => {
  const ship = useShipOrder();
  const [open, setOpen] = useState(false);
  if (!open) {
    return (
      <Button size="sm" variant="outline" onClick={() => setOpen(true)}>
        Ship order
      </Button>
    );
  }
  return (
    <div className="rounded border bg-card p-3">
      <Form
        schema={courier ? trackingSchema : shipmentSchema}
        onSubmit={(v) =>
          ship.mutate(
            {
              orderId,
              body: {
                courier: v.courier || undefined,
                service: v.service,
                tracking_number: v.tracking_number,
              },
            },
            { onSuccess: () => setOpen(false) },
          )
        }
      >
        {({ register, formState }) => (
          <>
            {courier ? (
              <p className="text-sm">
                The buyer chose <strong>{courier}</strong>.
              </p>
            ) : (
              <>
                <Input
                  label="Courier"
                  registration={register('courier')}
                  error={formState.errors['courier']}
                />
                <Input
                  label="Service"
                  registration={register('service')}
                  error={formState.errors['service']}
                />
              </>
            )}
            <Input
              label="Tracking number"
              registration={register('tracking_number')}
              error={formState.errors['tracking_number']}
            />
            <Button type="submit" size="sm" isLoading={ship.isPending}>
              Ship
            </Button>
          </>
        )}
      </Form>
    </div>
  );
};
