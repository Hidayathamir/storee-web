import { CircleCheck, ClipboardList, Truck, Wallet } from 'lucide-react';

import { StatusBadge, StatusTone } from '@/components/ui/status-badge';
import { Steps } from '@/components/ui/steps';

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

const TONES: Record<string, StatusTone> = {
  pending_payment: 'wait',
  paid: 'busy',
  shipped: 'busy',
  delivered: 'good',
  completed: 'good',
  return_requested: 'wait',
  return_disputed: 'wait',
};

export const OrderStatusBadge = ({ status }: { status: string }) => (
  <StatusBadge tone={TONES[status] ?? 'quiet'}>
    {orderStatusLabel(status)}
  </StatusBadge>
);

const STEPS = [
  { name: 'Ordered', icon: ClipboardList },
  { name: 'Paid', icon: Wallet },
  { name: 'Shipped', icon: Truck },
  { name: 'Received', icon: CircleCheck },
];
// The reason stopped and returned orders are missing here is because they do not follow these steps to the end.
const STEPS_DONE: Record<string, number> = {
  pending_payment: 1,
  paid: 2,
  shipped: 3,
  delivered: 3,
  completed: 4,
};

export const OrderSteps = ({ status }: { status: string }) => {
  const current = STEPS_DONE[status];
  if (current === undefined) return null;
  return (
    <Steps label="Order steps" steps={STEPS} current={current} showReached />
  );
};
