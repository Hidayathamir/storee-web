import {
  CircleCheck,
  ClipboardList,
  RotateCcw,
  Scale,
  Truck,
  Wallet,
} from 'lucide-react';

import { StatusBadge, StatusTone } from '@/components/ui/status-badge';
import { Steps } from '@/components/ui/steps';
import type { OrderReturn } from '@/types/api';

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
// The reason stopped orders are missing here is because they do not follow these steps to the end.
const STEPS_DONE: Record<string, number> = {
  pending_payment: 1,
  paid: 2,
  shipped: 3,
  delivered: 3,
  completed: 4,
};

// The reason only a disputed return shows the review is because the platform looks at no other return.
const returnSteps = (isDisputed: boolean) => [
  { name: 'Shipped', icon: Truck },
  { name: 'Return asked', icon: RotateCcw },
  ...(isDisputed ? [{ name: 'In review', icon: Scale }] : []),
  { name: 'Refunded', icon: Wallet },
];

type OrderStepsProps = { status: string; request: OrderReturn | null };

export const OrderSteps = ({ status, request }: OrderStepsProps) => {
  const steps = returnSteps(!!request?.seller_note);
  const returnStep = request
    ? {
        return_requested: 2,
        return_disputed: 3,
        refunded: steps.length,
      }[status]
    : undefined;
  const current = returnStep ?? STEPS_DONE[status];
  if (current === undefined) return null;
  return (
    <Steps
      label="Order steps"
      steps={returnStep ? steps : STEPS}
      current={current}
      showReached
    />
  );
};
