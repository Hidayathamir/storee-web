import { z } from 'zod';

import { ContentLayout } from '@/components/layouts/content-layout';
import { Head } from '@/components/seo';
import { Button } from '@/components/ui/button';
import { Form, Input, Select } from '@/components/ui/form';
import {
  useCreateVoucher,
  useDeleteVoucher,
  useVouchers,
} from '@/features/vouchers/api/vouchers';
import { formatPrice } from '@/utils/format';

const voucherSchema = z.object({
  code: z.string().min(1, 'Required').max(100),
  discount_type: z.enum(['amount', 'percent']),
  discount_value: z.coerce.number().min(0),
  min_spend: z.coerce.number().min(0).optional(),
  usage_limit: z.coerce.number().min(0).optional(),
  expires_at: z.string().min(1, 'Required'),
});

const SellerVouchersRoute = () => {
  const vouchersQuery = useVouchers();
  const createVoucher = useCreateVoucher();
  const deleteVoucher = useDeleteVoucher();
  const vouchers = vouchersQuery.data?.items ?? [];

  return (
    <ContentLayout title="Seller — Vouchers">
      <Head title="Seller vouchers" />
      <div className="grid gap-6 lg:grid-cols-3">
        <section className="h-fit rounded border bg-white p-4">
          <h2 className="font-semibold">Create voucher</h2>
          <Form
            schema={voucherSchema}
            onSubmit={(v) =>
              createVoucher.mutate({
                code: v.code,
                discount_type: v.discount_type,
                discount_value: Number(v.discount_value),
                min_spend: v.min_spend ? Number(v.min_spend) : undefined,
                usage_limit: v.usage_limit ? Number(v.usage_limit) : undefined,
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
                  options={[
                    { label: 'Amount', value: 'amount' },
                    { label: 'Percent', value: 'percent' },
                  ]}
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
        </section>

        <section className="space-y-2 lg:col-span-2">
          {vouchers.map((v) => (
            <div
              key={v.id}
              className="flex items-center justify-between rounded border bg-white p-3 text-sm"
            >
              <p>
                <strong>{v.code}</strong> · {v.discount_type} {v.discount_value}
                {v.discount_type === 'percent'
                  ? '%'
                  : ` (${formatPrice(v.discount_value)})`}{' '}
                · used {v.used_count}/{v.usage_limit || '∞'} · expires{' '}
                {new Date(v.expires_at).toLocaleDateString()}
              </p>
              <Button
                size="sm"
                variant="destructive"
                isLoading={deleteVoucher.isPending}
                onClick={() => deleteVoucher.mutate(v.id)}
              >
                Delete
              </Button>
            </div>
          ))}
          {vouchers.length === 0 && !vouchersQuery.isLoading && (
            <p className="text-sm text-gray-500">No vouchers yet.</p>
          )}
        </section>
      </div>
    </ContentLayout>
  );
};

export default SellerVouchersRoute;
