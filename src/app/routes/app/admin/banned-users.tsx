import { Ban } from 'lucide-react';

import { ContentLayout } from '@/components/layouts/content-layout';
import { Head } from '@/components/seo';
import { Button } from '@/components/ui/button';
import { EmptyState } from '@/components/ui/empty-state';
import { List, ListRow } from '@/components/ui/list-row';
import { QueryState } from '@/components/ui/query-state';
import { StatusBadge } from '@/components/ui/status-badge';
import {
  PeerAvatar,
  peerFullName,
} from '@/features/chat/components/peer-avatar';
import { useBannedUsers, useUnbanUser } from '@/features/users/api/bans';
import { formatDate } from '@/utils/format';

const AdminBannedUsersRoute = () => {
  const query = useBannedUsers();
  const unban = useUnbanUser();
  const users = query.data?.pages.flatMap((page) => page.items) ?? [];

  return (
    <ContentLayout title="Banned users">
      <Head title="Banned users" />
      <QueryState
        isLoading={query.isLoading}
        isError={query.isError && !query.data}
        onRetry={() => query.refetch()}
        loadingLabel="Loading banned users"
        errorMessage="Could not load the banned users."
      />
      {query.data && users.length === 0 && (
        <EmptyState
          icon={Ban}
          title="No banned users"
          hint="You can ban a user from a report, a shop or a product."
        />
      )}
      <List>
        {users.map((user) => (
          <ListRow
            key={user.id}
            media={<PeerAvatar peer={user} />}
            title={peerFullName(user)}
            badge={<StatusBadge tone="bad">Banned</StatusBadge>}
            actions={
              <Button
                size="sm"
                variant="outline"
                isLoading={unban.isPending && unban.variables === user.id}
                onClick={() => {
                  if (
                    window.confirm(
                      `Remove the ban of ${peerFullName(user)}? Their products come back, but cancelled orders stay cancelled.`,
                    )
                  )
                    unban.mutate(user.id);
                }}
              >
                Remove ban
              </Button>
            }
          >
            <p className="whitespace-pre-wrap break-words">{user.reason}</p>
            <p className="text-muted-foreground">
              Banned on {formatDate(user.banned_at)}
            </p>
          </ListRow>
        ))}
      </List>
      {query.hasNextPage && (
        <Button
          className="mt-4"
          variant="outline"
          isLoading={query.isFetchingNextPage}
          onClick={() => query.fetchNextPage()}
        >
          Load more
        </Button>
      )}
    </ContentLayout>
  );
};

export default AdminBannedUsersRoute;
