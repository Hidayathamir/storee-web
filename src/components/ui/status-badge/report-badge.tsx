import { StatusBadge } from './status-badge';

export const ReportBadge = ({ isResolved }: { isResolved: boolean }) => (
  <StatusBadge tone={isResolved ? 'good' : 'wait'}>
    {isResolved ? 'Resolved' : 'Open'}
  </StatusBadge>
);
