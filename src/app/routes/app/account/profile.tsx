import { z } from 'zod';

import { ContentLayout } from '@/components/layouts/content-layout';
import { Head } from '@/components/seo';
import { Button } from '@/components/ui/button';
import { Form, Input, Textarea } from '@/components/ui/form';
import { useUpdateProfile } from '@/features/users/api/update-profile';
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

const ProfileRoute = () => {
  const user = useUser();
  const updateProfile = useUpdateProfile();
  const u = user.data;

  return (
    <ContentLayout title="Profile">
      <Head title="Profile" />
      {!u ? (
        <p className="text-sm">Loading profile…</p>
      ) : (
        <div className="max-w-xl space-y-6">
          <section className="rounded border bg-white p-4 text-sm">
            <p>
              <strong>Username:</strong> {u.username}
            </p>
            <p>
              <strong>Email:</strong> {u.email || '—'}
            </p>
            <p>
              <strong>Email verified:</strong>{' '}
              {u.email_verified_at
                ? new Date(u.email_verified_at).toLocaleString()
                : 'No — check your inbox for the verification link'}
            </p>
          </section>

          <section className="rounded border bg-white p-4">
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
        </div>
      )}
    </ContentLayout>
  );
};

export default ProfileRoute;
