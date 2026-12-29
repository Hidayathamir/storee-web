import { CircleCheck, ClipboardList, Truck, Wallet } from 'lucide-react';

import { Steps } from '@/components/ui/steps';
import { cn } from '@/utils/cn';

const LABELS: Record<string, string> = {
  pending_payment: 'Pending payment',
  paid: 'Paid',
  shipped: 'Shipped',
  delivered: 'Delivered',
  completed: 'Completed',
  cancelled: 'Cancelled',
  expired: 'Expired',
  return_requested: 'Return requested',
  return_disputed: 'Return in review',
  refunded: 'Refunded',
};
export const orderStatusLabel = (status: string) => LABELS[status] ?? status;

const TONES: Record<string, string> = {
  pending_payment: 'bg-amber-100 text-amber-900',
  paid: 'bg-sky-100 text-sky-900',
  shipped: 'bg-sky-100 text-sky-900',
  delivered: 'bg-green-100 text-green-900',
  completed: 'bg-green-100 text-green-900',
  return_requested: 'bg-amber-100 text-amber-900',
  return_disputed: 'bg-amber-100 text-amber-900',
};

export const OrderStatusBadge = ({ status }: { status: string }) => (
  <span
    className={cn(
      'inline-flex w-fit shrink-0 items-center whitespace-nowrap rounded-full px-2 py-0.5 text-xs font-medium',
      TONES[status] ?? 'bg-muted text-muted-foreground',
    )}
  >
    {orderStatusLabel(status)}
  </span>
);

const STEPS = [
  { name: 'Ordered', icon: ClipboardList },
  { name: 'Paid', icon: Wallet },
  { name: 'Shipped', icon: Truck },
  { name: 'Received', icon: CircleCheck },
];
// The reason stopped and returned orders are missing here is because they do not follow these steps to the end.
const NEXT_STEP: Record<string, number> = {
  pending_payment: 1,
  paid: 2,
  shipped: 3,
  delivered: 3,
  completed: 4,
};

export const OrderSteps = ({ status }: { status: string }) => {
  const current = NEXT_STEP[status];
  if (current === undefined) return null;
  return <Steps label="Order steps" steps={STEPS} current={current} />;
};
