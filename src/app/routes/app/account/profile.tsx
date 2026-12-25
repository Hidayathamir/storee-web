import { useState } from 'react';
import { z } from 'zod';

import { ContentLayout } from '@/components/layouts/content-layout';
import { Head } from '@/components/seo';
import { Button } from '@/components/ui/button';
import { Form, Input, Textarea } from '@/components/ui/form';
import { QueryState } from '@/components/ui/query-state';
import {
  useFollowing,
  useFollowSeller,
  useUnfollowSeller,
} from '@/features/seller/api/ship-follow';
import {
  useUpdateProfile,
  useUploadAvatar,
} from '@/features/users/api/update-profile';
import { useUser } from '@/lib/auth';

const profileSchema = z.object({
  name: z.string().min(1, 'Required'),
  avatar_url: z.string().optional(),
  bio: z.string().max(500).optional(),
  current_password: z.string().optional(),
  password: z
    .string()
    .min(12, 'At least 12 characters')
    .or(z.literal(''))
    .optional(),
});

const FollowingSection = ({ userId }: { userId: number }) => {
  const following = useFollowing({ userId });
  const follow = useFollowSeller();
  const unfollow = useUnfollowSeller();
  const [sellerId, setSellerId] = useState('');
  const items = following.data?.items ?? [];
  return (
    <section className="rounded border bg-card p-4">
      <h2 className="font-semibold">Sellers I follow</h2>
      <QueryState
        isLoading={following.isLoading}
        isError={following.isError}
        onRetry={() => following.refetch()}
        loadingLabel="Loading sellers you follow"
        errorMessage="Could not load sellers you follow."
        skeletonClassName="h-10 w-full"
        skeletonCount={2}
      />
      <ul className="mt-2 space-y-1 text-sm">
        {items.map((s) => (
          <li key={s.id} className="flex items-center justify-between">
            <span>
              {s.name} (@{s.username})
            </span>
            <Button
              size="sm"
              variant="outline"
              isLoading={unfollow.isPending}
              onClick={() => unfollow.mutate(s.id)}
            >
              Unfollow
            </Button>
          </li>
        ))}
      </ul>
      {items.length === 0 && !following.isLoading && (
        <p className="text-sm text-muted-foreground">
          Not following anyone yet.
        </p>
      )}
      <div className="mt-3 flex gap-2">
        <label className="sr-only" htmlFor="seller-user-id">
          Seller user ID
        </label>
        <input
          id="seller-user-id"
          value={sellerId}
          onChange={(e) => setSellerId(e.target.value)}
          placeholder="Seller user ID"
          className="min-h-11 rounded-md border px-3 text-sm"
        />
        <Button
          size="sm"
          isLoading={follow.isPending}
          disabled={!sellerId}
          onClick={() => follow.mutate(Number(sellerId))}
        >
          Follow
        </Button>
      </div>
    </section>
  );
};

const ProfileRoute = () => {
  const user = useUser();
  const updateProfile = useUpdateProfile();
  const uploadAvatar = useUploadAvatar();
  const [avatarError, setAvatarError] = useState('');
  const u = user.data;

  return (
    <ContentLayout title="Profile">
      <Head title="Profile" />
      {!u ? (
        <p className="text-sm">Loading profile…</p>
      ) : (
        <div className="max-w-xl space-y-6">
          <section className="flex items-center gap-4 rounded border bg-card p-4 text-sm">
            {u.avatar_url ? (
              <img
                src={u.avatar_url}
                alt=""
                className="size-16 shrink-0 rounded-full object-cover"
              />
            ) : (
              <span
                aria-hidden="true"
                className="flex size-16 shrink-0 items-center justify-center rounded-full bg-primary text-xl font-semibold text-primary-foreground"
              >
                {u.name.charAt(0).toUpperCase()}
              </span>
            )}
            <div className="min-w-0">
              <label
                htmlFor="avatar-upload"
                className="flex min-h-11 cursor-pointer items-center gap-2 text-sm font-medium"
              >
                <span>
                  {uploadAvatar.isPending ? 'Uploading…' : 'Upload avatar'}
                </span>
                <input
                  id="avatar-upload"
                  type="file"
                  accept="image/*"
                  className="sr-only"
                  aria-label="Upload avatar"
                  disabled={uploadAvatar.isPending}
                  onChange={(e) => {
                    const f = e.target.files?.[0];
                    e.target.value = '';
                    if (!f) return;
                    setAvatarError('');
                    // The reason size and type are checked here is because the backend rejects non-images and files over 10MB, so failing fast avoids a wasted round trip.
                    if (!f.type.startsWith('image/')) {
                      setAvatarError('Please choose an image file.');
                      return;
                    }
                    if (f.size > 10 * 1024 * 1024) {
                      setAvatarError('Image must be 10MB or smaller.');
                      return;
                    }
                    uploadAvatar.mutate(f, {
                      onError: (err) =>
                        setAvatarError(err.message || 'Upload failed.'),
                    });
                  }}
                />
              </label>
              {avatarError && (
                <p className="text-xs text-destructive" role="alert">
                  {avatarError}
                </p>
              )}
              <p className="truncate">
                <strong>Username:</strong> {u.username}
              </p>
              <p className="truncate">
                <strong>Email:</strong> {u.email || '—'}
              </p>
              <p>
                <strong>Email verified:</strong>{' '}
                {u.email_verified_at
                  ? new Date(u.email_verified_at).toLocaleString()
                  : 'No — check your inbox for the verification link'}
              </p>
            </div>
          </section>

          <section className="rounded border bg-card p-4">
            <h2 className="font-semibold">Edit profile</h2>
            <Form
              schema={profileSchema}
              options={{
                defaultValues: {
                  name: u.name,
                  avatar_url: u.avatar_url,
                  bio: u.bio,
                },
              }}
              onSubmit={(values) => {
                const body: Record<string, string> = {
                  name: values.name,
                  avatar_url: values.avatar_url ?? '',
                  bio: values.bio ?? '',
                };
                if ((values as any).password) {
                  body.password = (values as any).password;
                  body.current_password =
                    (values as any).current_password ?? '';
                }
                updateProfile.mutate(body);
              }}
            >
              {({ register, formState }) => (
                <>
                  <Input
                    autoComplete="name"
                    label="Name"
                    defaultValue={u.name}
                    registration={register('name')}
                    error={formState.errors['name']}
                  />
                  <Input
                    label="Avatar URL"
                    defaultValue={u.avatar_url}
                    registration={register('avatar_url')}
                    error={formState.errors['avatar_url']}
                  />
                  <Textarea
                    label="Bio"
                    defaultValue={u.bio}
                    registration={register('bio')}
                    error={formState.errors['bio']}
                  />
                  <Input
                    label="New password (leave blank to keep)"
                    type="password"
                    registration={(register as any)('password')}
                    error={(formState.errors as any)['password']}
                  />
                  <Input
                    label="Current password (required to change password)"
                    type="password"
                    registration={(register as any)('current_password')}
                    error={(formState.errors as any)['current_password']}
                  />
                  <Button
                    type="submit"
                    size="sm"
                    isLoading={updateProfile.isPending}
                  >
                    Save
                  </Button>
                </>
              )}
            </Form>
          </section>
          <FollowingSection userId={u.id} />
        </div>
      )}
    </ContentLayout>
  );
};

export default ProfileRoute;
