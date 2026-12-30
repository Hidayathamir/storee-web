import { MapPin } from 'lucide-react';
import { useState } from 'react';

import { ContentLayout } from '@/components/layouts/content-layout';
import { Head } from '@/components/seo';
import { Button } from '@/components/ui/button';
import { EmptyState } from '@/components/ui/empty-state';
import { Form, FormPanel } from '@/components/ui/form';
import { QueryState } from '@/components/ui/query-state';
import {
  useAddresses,
  useCreateAddress,
  useDeleteAddress,
  useSetDefaultAddress,
  useUpdateAddress,
} from '@/features/addresses/api/addresses';
import {
  AddressFields,
  addressSchema,
} from '@/features/addresses/components/address-fields';
import { Address } from '@/types/api';
import { confirmDelete } from '@/utils/confirm-delete';

const AddressCard = ({ address }: { address: Address }) => {
  const setDefault = useSetDefaultAddress();
  const deleteAddress = useDeleteAddress();
  const updateAddress = useUpdateAddress();
  const [isEditing, setEditing] = useState(false);

  return (
    <div className="rounded border bg-card p-4 text-sm">
      <p>
        <strong>{address.recipient_name}</strong> · {address.phone} ·{' '}
        <span className="capitalize">{address.label}</span>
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
            {(form) => (
              <>
                <AddressFields {...form} />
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
            isError={addressesQuery.isLoadingError}
            onRetry={() => addressesQuery.refetch()}
            loadingLabel="Loading addresses"
            errorMessage="Could not load your addresses."
            skeletonClassName="h-20 w-full"
          />
          {(addressesQuery.data ?? []).map((a) => (
            <AddressCard key={a.id} address={a} />
          ))}
          {!addressesQuery.isLoading &&
            !addressesQuery.isLoadingError &&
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
            {(form) => (
              <>
                <AddressFields {...form} />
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
