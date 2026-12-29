import { Shipment } from '@/types/api';
import { cn } from '@/utils/cn';
import { formatDate } from '@/utils/format';

const STEPS = [
  { status: 'picked_up', label: 'Picked up by the courier' },
  { status: 'in_transit', label: 'On the way' },
  { status: 'out_for_delivery', label: 'Out for delivery' },
  { status: 'delivered', label: 'Delivered' },
];

export const ShipmentTracking = ({ shipment }: { shipment: Shipment }) => {
  const events = shipment.events ?? [];
  // The reason old steps without an event are left out is because a buyer can confirm the receipt before the courier did all steps.
  const isDelivered = events.some((event) => event.status === 'delivered');
  const current = events.at(-1)?.status;
  return (
    <section className="rounded border bg-card p-4 text-sm">
      <h2 className="font-semibold">Shipment</h2>
      <p className="mt-1 break-words">
        {shipment.courier} {shipment.service} · Tracking:{' '}
        {shipment.tracking_number}
      </p>
      <ol aria-label="Delivery steps" className="mt-3">
        {STEPS.map(({ status, label }) => {
          const event = events.find((e) => e.status === status);
          if (!event && isDelivered) return null;
          return (
            <li
              key={status}
              aria-current={status === current ? 'step' : undefined}
              className="group flex gap-3"
            >
              <span aria-hidden="true" className="flex flex-col items-center">
                <span
                  className={cn(
                    'mt-1 size-3 shrink-0 rounded-full border-2',
                    event
                      ? 'border-primary bg-primary'
                      : 'border-muted-foreground',
                  )}
                />
                <span className="w-px flex-1 bg-border group-last:hidden" />
              </span>
              <span
                className={cn(
                  'pb-4 group-last:pb-0',
                  !event && 'text-muted-foreground',
                  status === current && 'font-medium',
                )}
              >
                {label}
                {event?.place && ` · ${event.place}`}
                {event ? (
                  <time
                    dateTime={event.created_at}
                    className="block font-normal text-muted-foreground"
                  >
                    {formatDate(event.created_at)}
                  </time>
                ) : (
                  <span className="sr-only"> (not yet)</span>
                )}
              </span>
            </li>
          );
        })}
      </ol>
    </section>
  );
};
