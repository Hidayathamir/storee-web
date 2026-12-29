import { Ticket } from 'lucide-react';
import { useState } from 'react';
import { z } from 'zod';

import { ContentLayout } from '@/components/layouts/content-layout';
import { Head } from '@/components/seo';
import { Button } from '@/components/ui/button';
import { EmptyState } from '@/components/ui/empty-state';
import { Form, Input, Select, FormPanel } from '@/components/ui/form';
import { List, ListRow } from '@/components/ui/list-row';
import { QueryState } from '@/components/ui/query-state';
import { PeriodBadge } from '@/components/ui/status-badge';
import {
  useCreateVoucher,
  useDeleteVoucher,
  useUpdateVoucher,
  useVouchers,
} from '@/features/vouchers/api/vouchers';
import { useUser } from '@/lib/auth';
import type { Voucher } from '@/types/api';
import { confirmDelete } from '@/utils/confirm-delete';
import { formatPrice, formatDay } from '@/utils/format';

const toLocalInput = (iso: string) => {
  const d = new Date(iso);
  const pad = (n: number) => String(n).padStart(2, '0');
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(d.getHours())}:${pad(d.getMinutes())}`;
};

type DiscountType = 'amount' | 'percent' | 'shipping';

// The reason only the platform has free shipping is because sellers do not get the shipping cost.
const discountTypes = (isPlatform: boolean) => [
  { label: 'Amount', value: 'amount' },
  { label: 'Percent', value: 'percent' },
  ...(isPlatform ? [{ label: 'Free shipping', value: 'shipping' }] : []),
];

const discountText = (voucher: Voucher) => {
  const least = voucher.min_spend
    ? ` from ${formatPrice(voucher.min_spend)}`
    : '';
  if (voucher.discount_type === 'percent')
    return `${voucher.discount_value}% off${least}`;
  const amount = formatPrice(voucher.discount_value);
  return voucher.discount_type === 'shipping'
    ? `Free shipping, up to ${amount}${least}`
    : `${amount} off${least}`;
};

const VoucherRow = ({ voucher }: { voucher: Voucher }) => {
  const [editing, setEditing] = useState(false);
  const isPlatform = voucher.seller_id == null;
  const updateVoucher = useUpdateVoucher();
  const deleteVoucher = useDeleteVoucher();
  if (editing) {
    return (
      <li className="bg-muted/40 p-4">
        <Form
          schema={voucherSchema}
          options={{
            defaultValues: {
              code: voucher.code,
              discount_type: voucher.discount_type as DiscountType,
              discount_value: voucher.discount_value,
              min_spend: voucher.min_spend,
              usage_limit: voucher.usage_limit,
              per_user_limit: voucher.per_user_limit || undefined,
              expires_at: toLocalInput(voucher.expires_at),
            },
          }}
          onSubmit={(v) =>
            updateVoucher.mutate(
              {
                id: voucher.id,
                body: {
                  code: v.code,
                  discount_type: v.discount_type,
                  discount_value: Number(v.discount_value),
                  min_spend: v.min_spend ? Number(v.min_spend) : undefined,
                  usage_limit: v.usage_limit
                    ? Number(v.usage_limit)
                    : undefined,
                  per_user_limit: v.per_user_limit,
                  expires_at: new Date(v.expires_at).toISOString(),
                },
              },
              { onSuccess: () => setEditing(false) },
            )
          }
        >
          {({ register, formState }) => (
            <>
              <Input
                label="Voucher code"
                registration={register('code')}
                error={formState.errors['code']}
              />
              <Select
                label="Discount type"
                registration={register('discount_type')}
                error={formState.errors['discount_type']}
                options={discountTypes(isPlatform)}
              />
              <Input
                label="Discount value"
                type="number"
                registration={register('discount_value')}
                error={formState.errors['discount_value']}
              />
              <Input
                label="Min spend"
                type="number"
                registration={register('min_spend')}
                error={formState.errors['min_spend']}
              />
              <Input
                label="Usage limit"
                type="number"
                registration={register('usage_limit')}
                error={formState.errors['usage_limit']}
              />
              <Input
                label="Uses per buyer (1-5)"
                type="number"
                registration={register('per_user_limit')}
                error={formState.errors['per_user_limit']}
              />
              <Input
                label="Expires at"
                type="datetime-local"
                registration={register('expires_at')}
                error={formState.errors['expires_at']}
              />
              <Button
                type="submit"
                size="sm"
                isLoading={updateVoucher.isPending}
              >
                Save voucher
              </Button>{' '}
              <Button
                type="button"
                size="sm"
                variant="outline"
                onClick={() => setEditing(false)}
              >
                Cancel
              </Button>
            </>
          )}
        </Form>
      </li>
    );
  }
  return (
    <ListRow
      title={voucher.code}
      badge={
        <PeriodBadge
          endsAt={voucher.expires_at}
          isUsedUp={
            voucher.usage_limit > 0 && voucher.used_count >= voucher.usage_limit
          }
        />
      }
      actions={
        <>
          <Button size="sm" variant="outline" onClick={() => setEditing(true)}>
            Edit
          </Button>
          <Button
            size="sm"
            variant="danger"
            isLoading={deleteVoucher.isPending}
            onClick={confirmDelete(() => deleteVoucher.mutate(voucher.id))}
          >
            Delete
          </Button>
        </>
      }
    >
      <p>{discountText(voucher)}</p>
      <p className="text-muted-foreground">
        Used {voucher.used_count}
        {voucher.usage_limit > 0 && ` of ${voucher.usage_limit}`}
        {voucher.per_user_limit > 0 && ` · ${voucher.per_user_limit} per buyer`}
        {' · Until '}
        {formatDay(voucher.expires_at)}
      </p>
    </ListRow>
  );
};

const voucherSchema = z
  .object({
    code: z.string().min(1, 'Required').max(100),
    discount_type: z.enum(['amount', 'percent', 'shipping']),
    discount_value: z.coerce.number<number | string>().min(1).int(),
    min_spend: z.coerce.number<number | string>().min(0).int().optional(),
    usage_limit: z.coerce.number<number | string>().min(0).int().optional(),
    // The reason an empty field becomes undefined is because the server then applies its default of one use.
    per_user_limit: z
      .union([z.number(), z.string()])
      .optional()
      .transform((v) => (v === '' || v == null ? undefined : Number(v)))
      .pipe(z.number().int().min(1).max(5).optional()),
    expires_at: z.string().min(1, 'Required'),
  })
  .refine((v) => v.discount_type !== 'percent' || v.discount_value <= 100, {
    message: 'Percent discount must be at most 100',
    path: ['discount_value'],
  });

const SellerVouchersRoute = () => {
  const user = useUser().data;
  // The reason an admin has no seller filter is because admins manage the vouchers of the platform and of every shop.
  const vouchersQuery = useVouchers({
    sellerId: user?.is_admin ? undefined : user?.id,
    queryConfig: { enabled: !!user },
  });
  const createVoucher = useCreateVoucher();
  const isPlatform = !!user?.is_admin;
  const vouchers = vouchersQuery.data?.items ?? [];

  return (
    <ContentLayout title="Seller vouchers">
      <Head title="Seller vouchers" />
      <div className="grid gap-6 lg:grid-cols-3">
        <FormPanel title="Create voucher" openLabel="New voucher">
          <Form
            schema={voucherSchema}
            onSubmit={(v) =>
              createVoucher.mutate({
                code: v.code,
                discount_type: v.discount_type,
                discount_value: Number(v.discount_value),
                min_spend: v.min_spend ? Number(v.min_spend) : undefined,
                usage_limit: v.usage_limit ? Number(v.usage_limit) : undefined,
                per_user_limit: v.per_user_limit,
                expires_at: new Date(v.expires_at).toISOString(),
              })
            }
          >
            {({ register, formState }) => (
              <>
                <Input
                  label="Code"
                  registration={register('code')}
                  error={formState.errors['code']}
                />
                <Select
                  label="Discount type"
                  registration={register('discount_type')}
                  error={formState.errors['discount_type']}
                  options={discountTypes(isPlatform)}
                />
                <Input
                  label="Discount value"
                  type="number"
                  registration={register('discount_value')}
                  error={formState.errors['discount_value']}
                />
                <Input
                  label="Min spend"
                  type="number"
                  registration={register('min_spend')}
                  error={formState.errors['min_spend']}
                />
                <Input
                  label="Usage limit"
                  type="number"
                  registration={register('usage_limit')}
                  error={formState.errors['usage_limit']}
                />
                <Input
                  label="Uses per buyer (1-5)"
                  type="number"
                  registration={register('per_user_limit')}
                  error={formState.errors['per_user_limit']}
                />
                <Input
                  label="Expires at"
                  type="datetime-local"
                  registration={register('expires_at')}
                  error={formState.errors['expires_at']}
                />
                <Button
                  type="submit"
                  size="sm"
                  isLoading={createVoucher.isPending}
                >
                  Create
                </Button>
              </>
            )}
          </Form>
        </FormPanel>

        <section className="min-w-0 space-y-2 lg:col-span-2">
          <List>
            {vouchers.map((v) => (
              <VoucherRow key={v.id} voucher={v} />
            ))}
          </List>
          <QueryState
            isLoading={vouchersQuery.isLoading}
            isError={vouchersQuery.isError}
            onRetry={() => vouchersQuery.refetch()}
            loadingLabel="Loading vouchers"
            errorMessage="Could not load this list."
            skeletonClassName="h-16 w-full"
            skeletonCount={2}
          />
          {vouchers.length === 0 &&
            !vouchersQuery.isLoading &&
            !vouchersQuery.isError && (
              <EmptyState
                icon={Ticket}
                title="No vouchers yet"
                hint="Create a voucher and share its code with your buyers."
              />
            )}
        </section>
      </div>
    </ContentLayout>
  );
};

export default SellerVouchersRoute;
