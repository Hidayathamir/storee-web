import { StatusBadge, StatusTone } from './status-badge';

type PeriodBadgeProps = {
  startsAt?: string;
  endsAt: string;
  isUsedUp?: boolean;
};

const statusOf = ({
  startsAt,
  endsAt,
  isUsedUp,
}: PeriodBadgeProps): [string, StatusTone] => {
  if (new Date(endsAt) <= new Date()) return ['Ended', 'quiet'];
  if (isUsedUp) return ['Used up', 'quiet'];
  if (startsAt && new Date(startsAt) > new Date()) return ['Planned', 'busy'];
  return ['Running', 'good'];
};

export const PeriodBadge = (props: PeriodBadgeProps) => {
  const [text, tone] = statusOf(props);
  return <StatusBadge tone={tone}>{text}</StatusBadge>;
};
