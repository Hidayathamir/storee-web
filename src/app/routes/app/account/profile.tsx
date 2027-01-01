import { Store } from 'lucide-react';
import { useState } from 'react';
import { Link } from 'react-router';
import { z } from 'zod';

import { ContentLayout } from '@/components/layouts/content-layout';
import { Head } from '@/components/seo';
import { Button } from '@/components/ui/button';
import { EmptyState } from '@/components/ui/empty-state';
import { Form, Input, Textarea } from '@/components/ui/form';
import { useNotifications } from '@/components/ui/notifications';
import { QueryState } from '@/components/ui/query-state';
import { paths } from '@/config/paths';
import {
  useFollowing,
  useUnfollowSeller,
} from '@/features/seller/api/ship-follow';
import {
  useUpdateProfile,
  useUploadAvatar,
  useResendVerification,
  useChangePassword,
} from '@/features/users/api/update-profile';
import { useUser } from '@/lib/auth';
import type { User } from '@/types/api';
import { formatDate } from '@/utils/format';

const profileSchema = z.object({
  name: z.string().min(1, 'Required'),
  bio: z.string().max(500).optional(),
});

const passwordSchema = z.object({
  current_password: z.string().min(1, 'Required'),
  password: z.string().min(12, 'At least 12 characters'),
});

// The reason this form has its own state is because a loading button must show only on the form that the user sent.
const PasswordSection = ({ user }: { user: User }) => {
  const changePassword = useChangePassword();
  const notify = useNotifications((s) => s.addNotification);
  const [formKey, setFormKey] = useState(0);
  return (
    <section className="rounded border bg-card p-4">
      <h2 className="mb-3 font-semibold">Change password</h2>
      <Form
        key={formKey}
        schema={passwordSchema}
        onSubmit={(values) =>
          changePassword.mutate(
            { user, ...values },
            {
              onSuccess: () => {
                setFormKey((key) => key + 1);
                notify({
                  type: 'success',
                  title: 'Password changed',
                  message: 'Your other devices must log in again.',
                });
              },
            },
          )
        }
      >
        {({ register, formState }) => (
          <>
            <Input
              label="Current password"
              type="password"
              autoComplete="current-password"
              registration={register('current_password')}
              error={formState.errors['current_password']}
            />
            <Input
              label="New password"
              type="password"
              autoComplete="new-password"
              hint="At least 12 characters."
              registration={register('password')}
              error={formState.errors['password']}
            />
            <Button
              type="submit"
              size="sm"
              isLoading={changePassword.isPending}
            >
              Change password
            </Button>
          </>
        )}
      </Form>
    </section>
  );
};

const FollowingSection = ({ userId }: { userId: number }) => {
  const following = useFollowing({ userId });
  const unfollow = useUnfollowSeller();
  const items = following.data?.items ?? [];
  return (
    <section className="rounded border bg-card p-4">
      <h2 className="font-semibold">Sellers I follow</h2>
      <QueryState
        isLoading={following.isLoading}
        isError={following.isLoadingError}
        onRetry={() => following.refetch()}
        loadingLabel="Loading sellers you follow"
        errorMessage="Could not load sellers you follow."
        skeletonClassName="h-10 w-full"
        skeletonCount={2}
      />
      <ul className="mt-2 space-y-1 text-sm">
        {items.map((s) => (
          <li key={s.id} className="flex items-center justify-between">
            <Link
              to={paths.shop.getHref(s.id)}
              className="inline-flex min-h-11 min-w-0 items-center break-words text-primary underline underline-offset-4 hover:no-underline"
            >
              {s.name} (@{s.username})
            </Link>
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
        <EmptyState
          icon={Store}
          title="You follow no shops yet"
          hint="Open a shop and choose “Follow” to see it here."
        />
      )}
    </section>
  );
};

const ResendVerification = ({ email }: { email: string }) => {
  const notify = useNotifications((s) => s.addNotification);
  const resend = useResendVerification();
  return (
    <Button
      size="sm"
      variant="outline"
      className="mt-2"
      isLoading={resend.isPending}
      disabled={resend.isSuccess}
      onClick={() =>
        resend.mutate(email, {
          onSuccess: () =>
            notify({
              type: 'success',
              title: 'Email sent',
              message: `Open the link that we sent to ${email}.`,
            }),
        })
      }
    >
      {resend.isSuccess ? 'Email sent' : 'Send the email again'}
    </Button>
  );
};

const ProfileRoute = () => {
  const user = useUser();
  const updateProfile = useUpdateProfile();
  const uploadAvatar = useUploadAvatar();
  const notify = useNotifications((s) => s.addNotification);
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
                className="mb-2 inline-flex min-h-11 cursor-pointer items-center gap-2 rounded-md border px-3 text-sm font-medium focus-within:ring-2 focus-within:ring-ring hover:bg-accent"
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
                  ? formatDate(u.email_verified_at)
                  : 'No. Open the link in our email.'}
              </p>
              {!u.email_verified_at && u.email && (
                <ResendVerification email={u.email} />
              )}
            </div>
          </section>

          <section className="rounded border bg-card p-4">
            <h2 className="font-semibold">Edit profile</h2>
            <Form
              schema={profileSchema}
              options={{
                defaultValues: {
                  name: u.name,
                  bio: u.bio,
                },
              }}
              onSubmit={(values) =>
                updateProfile.mutate(
                  { name: values.name, bio: values.bio ?? '' },
                  {
                    onSuccess: () =>
                      notify({ type: 'success', title: 'Profile saved' }),
                  },
                )
              }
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
                  <Textarea
                    label="Bio"
                    defaultValue={u.bio}
                    registration={register('bio')}
                    error={formState.errors['bio']}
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
          <PasswordSection user={u} />
          <FollowingSection userId={u.id} />
        </div>
      )}
    </ContentLayout>
  );
};

export default ProfileRoute;
