import { MapPin } from 'lucide-react';
import { useState } from 'react';
import { z } from 'zod';

import { ContentLayout } from '@/components/layouts/content-layout';
import { Head } from '@/components/seo';
import { Button } from '@/components/ui/button';
import { EmptyState } from '@/components/ui/empty-state';
import { Form, Input, Textarea, FormPanel } from '@/components/ui/form';
import { QueryState } from '@/components/ui/query-state';
import {
  useAddresses,
  useCreateAddress,
  useDeleteAddress,
  useSetDefaultAddress,
  useUpdateAddress,
} from '@/features/addresses/api/addresses';
import {
  PROVINCE_LIST_ID,
  ProvinceOptions,
} from '@/features/addresses/components/province-options';
import { Address } from '@/types/api';
import { confirmDelete } from '@/utils/confirm-delete';

const addressSchema = z.object({
  recipient_name: z.string().min(1, 'Required'),
  phone: z.string().min(1, 'Required'),
  label: z.enum(['home', 'office', 'other']),
  province: z.string().min(1, 'Required'),
  city: z.string().min(1, 'Required'),
  district: z.string().min(1, 'Required'),
  postal_code: z.string().min(1, 'Required'),
  detail: z.string().min(1, 'Required'),
});

const AddressFields = ({
  register,
  formState,
}: {
  register: ReturnType<typeof Object>;
  formState: { errors: Record<string, any> };
}) => (
  <>
    <Input
      autoComplete="name"
      label="Recipient name"
      registration={(register as any)('recipient_name')}
      error={formState.errors['recipient_name']}
    />
    <Input
      autoComplete="tel"
      label="Phone"
      registration={(register as any)('phone')}
      error={formState.errors['phone']}
    />
    <Input
      label="Label (home/office/other)"
      registration={(register as any)('label')}
      error={formState.errors['label']}
    />
    <Input
      label="Province"
      list={PROVINCE_LIST_ID}
      registration={(register as any)('province')}
      error={formState.errors['province']}
    />
    <ProvinceOptions />
    <Input
      label="City"
      registration={(register as any)('city')}
      error={formState.errors['city']}
    />
    <Input
      label="District"
      registration={(register as any)('district')}
      error={formState.errors['district']}
    />
    <Input
      autoComplete="postal-code"
      label="Postal code"
      registration={(register as any)('postal_code')}
      error={formState.errors['postal_code']}
    />
    <Textarea
      label="Full address detail"
      registration={(register as any)('detail')}
      error={formState.errors['detail']}
    />
  </>
);

const AddressCard = ({ address }: { address: Address }) => {
  const setDefault = useSetDefaultAddress();
  const deleteAddress = useDeleteAddress();
  const updateAddress = useUpdateAddress();
  const [isEditing, setEditing] = useState(false);

  return (
    <div className="rounded border bg-card p-4 text-sm">
      <p>
        <strong>{address.recipient_name}</strong> · {address.phone} ·{' '}
        {address.label}
        {address.is_default ? ' · default' : ''}
      </p>
      <p className="text-muted-foreground">
        {address.detail}, {address.district}, {address.city}, {address.province}{' '}
        {address.postal_code}
      </p>
      <div className="mt-3 flex flex-wrap gap-2">
        <Button
          size="sm"
          variant="outline"
          aria-expanded={isEditing}
          onClick={() => setEditing(!isEditing)}
        >
          Edit
        </Button>
        {!address.is_default && (
          <Button
            size="sm"
            variant="outline"
            isLoading={setDefault.isPending}
            onClick={() => setDefault.mutate(address.id)}
          >
            Set default
          </Button>
        )}
        <Button
          size="sm"
          variant="danger"
          isLoading={deleteAddress.isPending}
          onClick={confirmDelete(() => deleteAddress.mutate(address.id))}
        >
          Delete
        </Button>
      </div>
      {isEditing && (
        <div className="mt-4">
          <Form
            schema={addressSchema}
            options={{
              defaultValues: {
                recipient_name: address.recipient_name,
                phone: address.phone,
                label: (['home', 'office', 'other'].includes(address.label)
                  ? address.label
                  : 'home') as 'home' | 'office' | 'other',
                province: address.province,
                city: address.city,
                district: address.district,
                postal_code: address.postal_code,
                detail: address.detail,
              },
            }}
            onSubmit={(values) =>
              updateAddress.mutate(
                { id: address.id, body: values },
                { onSuccess: () => setEditing(false) },
              )
            }
          >
            {({ register, formState }) => (
              <>
                <AddressFields register={register} formState={formState} />
                <Button
                  type="submit"
                  size="sm"
                  isLoading={updateAddress.isPending}
                >
                  Save changes
                </Button>
              </>
            )}
          </Form>
        </div>
      )}
    </div>
  );
};

const AddressesRoute = () => {
  const addressesQuery = useAddresses();
  const createAddress = useCreateAddress();

  return (
    <ContentLayout title="Addresses">
      <Head title="Addresses" />
      <div className="grid gap-6 lg:grid-cols-3">
        <div className="space-y-3 lg:col-span-2">
          <QueryState
            isLoading={addressesQuery.isLoading}
            isError={addressesQuery.isError}
            onRetry={() => addressesQuery.refetch()}
            loadingLabel="Loading addresses"
            errorMessage="Could not load your addresses."
            skeletonClassName="h-20 w-full"
          />
          {(addressesQuery.data ?? []).map((a) => (
            <AddressCard key={a.id} address={a} />
          ))}
          {!addressesQuery.isLoading &&
            !addressesQuery.isError &&
            (addressesQuery.data ?? []).length === 0 && (
              <EmptyState
                icon={MapPin}
                title="No addresses yet"
                hint="Add an address, so that sellers know where to send your orders."
              />
            )}
        </div>
        <FormPanel title="Add address" openLabel="New address">
          <Form
            schema={addressSchema}
            onSubmit={(v) => createAddress.mutate(v)}
          >
            {({ register, formState }) => (
              <>
                <AddressFields register={register} formState={formState} />
                <Button
                  type="submit"
                  size="sm"
                  isLoading={createAddress.isPending}
                >
                  Add
                </Button>
              </>
            )}
          </Form>
        </FormPanel>
      </div>
    </ContentLayout>
  );
};

export default AddressesRoute;
