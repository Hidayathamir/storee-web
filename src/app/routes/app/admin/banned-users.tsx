import { ContentLayout } from '@/components/layouts/content-layout';
import { Head } from '@/components/seo';
import { Button } from '@/components/ui/button';
import { QueryState } from '@/components/ui/query-state';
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
        <p className="rounded border bg-card p-8 text-center">
          No banned users
        </p>
      )}
      <ul className="space-y-2">
        {users.map((user) => (
          <li
            key={user.id}
            className="flex flex-wrap items-center gap-3 rounded border bg-card p-3 text-sm"
          >
            <PeerAvatar peer={user} />
            <div className="min-w-0 flex-1 basis-48">
              <p className="break-words font-medium">{peerFullName(user)}</p>
              <p className="text-muted-foreground">
                Banned on {formatDate(user.banned_at)}
              </p>
              <p className="whitespace-pre-wrap break-words">{user.reason}</p>
            </div>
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
          </li>
        ))}
      </ul>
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
