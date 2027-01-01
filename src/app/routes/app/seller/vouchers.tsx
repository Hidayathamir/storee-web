import { Ticket } from 'lucide-react';
import { useState } from 'react';
import type { UseFormReturn } from 'react-hook-form';
import { z } from 'zod';

import { ContentLayout } from '@/components/layouts/content-layout';
import { Head } from '@/components/seo';
import { Button } from '@/components/ui/button';
import { EmptyState } from '@/components/ui/empty-state';
import {
  Form,
  Input,
  Select,
  FormPanel,
  MoneyInput,
} from '@/components/ui/form';
import { List, ListRow } from '@/components/ui/list-row';
import { useNotifications } from '@/components/ui/notifications';
import { QueryState } from '@/components/ui/query-state';
import { PeriodBadge } from '@/components/ui/status-badge';
import {
  useCreateVoucher,
  useDeleteVoucher,
  useUpdateVoucher,
  useVouchers,
} from '@/features/vouchers/api/vouchers';
import { discountText } from '@/features/vouchers/utils/discount-text';
import { useUser } from '@/lib/auth';
import type { Voucher } from '@/types/api';
import { confirmDelete } from '@/utils/confirm-delete';
import { formatDate } from '@/utils/format';
import { fromLocalInput, inDays, toLocalInput } from '@/utils/local-input';
import { money, optionalMoney, parseMoney } from '@/utils/money';

type DiscountType = 'amount' | 'percent' | 'shipping';

// The reason only the platform has free shipping is because sellers do not get the shipping cost.
const discountTypes = (isPlatform: boolean) => [
  { label: 'Amount', value: 'amount' },
  { label: 'Percent', value: 'percent' },
  ...(isPlatform ? [{ label: 'Free shipping', value: 'shipping' }] : []),
];

const voucherSchema = z
  .object({
    code: z
      .string()
      .trim()
      .toUpperCase()
      .min(1, 'Required')
      .max(100)
      .regex(/^[A-Z0-9]*$/, 'Use only letters and digits, without spaces'),
    discount_type: z.enum(['amount', 'percent', 'shipping']),
    discount_value: money(),
    min_spend: optionalMoney(),
    usage_limit: z.coerce.number<number | string>().min(0).int().optional(),
    // The reason an empty field becomes undefined is because the server then applies its default of one use.
    per_user_limit: z
      .union([z.number(), z.string()])
      .optional()
      .transform((v) => (v === '' || v == null ? undefined : Number(v)))
      .pipe(z.number().int().min(1).max(5).optional()),
    max_discount: optionalMoney(),
    starts_at: z.string().min(1, 'Required'),
    expires_at: z.string().min(1, 'Required'),
  })
  .refine((v) => v.discount_type !== 'percent' || v.discount_value <= 100, {
    message: 'Percent discount must be at most 100',
    path: ['discount_value'],
  })
  .refine((v) => v.expires_at > v.starts_at, {
    message: 'The voucher must end after it starts',
    path: ['expires_at'],
  })
  .refine((v) => new Date(v.expires_at) > new Date(), {
    message: 'The voucher must end in the future',
    path: ['expires_at'],
  });

type VoucherValues = z.output<typeof voucherSchema>;

type VoucherFieldsProps = {
  form: UseFormReturn<z.input<typeof voucherSchema>, unknown, VoucherValues>;
  codeLabel: string;
  isPlatform: boolean;
  isUsed?: boolean;
};

const toBody = (v: VoucherValues, saved?: Voucher) => ({
  code: v.code,
  discount_type: v.discount_type,
  discount_value: v.discount_value,
  min_spend: v.min_spend || undefined,
  usage_limit: v.usage_limit || undefined,
  per_user_limit: v.per_user_limit,
  max_discount:
    v.discount_type === 'percent' ? v.max_discount || undefined : undefined,
  starts_at: fromLocalInput(v.starts_at, saved?.starts_at),
  expires_at: fromLocalInput(v.expires_at, saved?.expires_at),
});

const VALUE_HINTS: Record<DiscountType, string> = {
  amount: 'Rupiah off the products of your shop.',
  percent: 'From 1 to 100 percent.',
  shipping: 'The most rupiah that you pay for the shipping.',
};

const VoucherFields = ({
  form,
  codeLabel,
  isPlatform,
  isUsed,
}: VoucherFieldsProps) => {
  const { register, formState, watch } = form;
  const [type = 'amount', value, least, most] = watch([
    'discount_type',
    'discount_value',
    'min_spend',
    'max_discount',
  ]);
  const limit = (
    <Input
      label="Usage limit"
      type="number"
      hint="For all buyers together. Empty means no limit."
      registration={register('usage_limit')}
      error={formState.errors['usage_limit']}
    />
  );
  const end = (
    <Input
      label="Expires at"
      type="datetime-local"
      registration={register('expires_at')}
      error={formState.errors['expires_at']}
    />
  );
  if (isUsed)
    return (
      <>
        <p className="text-sm">
          Buyers used this voucher, so only the limit and the end can change.
        </p>
        {limit}
        {end}
      </>
    );
  const canBeFree =
    type === 'amount' &&
    parseMoney(value) > 0 &&
    parseMoney(least) <= parseMoney(value);
  return (
    <>
      <Input
        label={codeLabel}
        className="uppercase"
        hint="Buyers see this code at checkout, for example HEMAT10."
        registration={register('code')}
        error={formState.errors['code']}
      />
      <Select
        label="Discount type"
        registration={register('discount_type')}
        error={formState.errors['discount_type']}
        options={discountTypes(isPlatform)}
      />
      <MoneyInput
        label="Discount value"
        hint={
          isPlatform && type === 'amount'
            ? 'Rupiah off the whole cart, for products of every shop.'
            : VALUE_HINTS[type]
        }
        registration={register('discount_value')}
        error={formState.errors['discount_value']}
      />
      {type === 'percent' && (
        <MoneyInput
          label="Maximum discount"
          hint="The most rupiah that one order can save. Empty means no maximum."
          registration={register('max_discount')}
          error={formState.errors['max_discount']}
        />
      )}
      <MoneyInput
        label="Min spend"
        hint="The buyer must spend this many rupiah. Empty means no minimum."
        registration={register('min_spend')}
        error={formState.errors['min_spend']}
      />
      {limit}
      <Input
        label="Uses per buyer (1-5)"
        type="number"
        hint="Empty means one time."
        registration={register('per_user_limit')}
        error={formState.errors['per_user_limit']}
      />
      <Input
        label="Starts at"
        type="datetime-local"
        registration={register('starts_at')}
        error={formState.errors['starts_at']}
      />
      {end}
      {parseMoney(value) > 0 && (
        <div className="space-y-1 rounded-md border border-dashed p-3 text-sm">
          <p>
            Buyers see:{' '}
            <strong>
              {discountText({
                discount_type: type,
                discount_value: parseMoney(value),
                min_spend: parseMoney(least),
                max_discount: type === 'percent' ? parseMoney(most) : 0,
              })}
            </strong>
          </p>
          {canBeFree && (
            <p className="text-destructive">
              A small order is free with this voucher. Use a min spend above the
              discount.
            </p>
          )}
        </div>
      )}
    </>
  );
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
              min_spend: voucher.min_spend || undefined,
              usage_limit: voucher.usage_limit || undefined,
              per_user_limit: voucher.per_user_limit || undefined,
              max_discount: voucher.max_discount || undefined,
              starts_at: toLocalInput(voucher.starts_at),
              expires_at: toLocalInput(voucher.expires_at),
            },
          }}
          onSubmit={(v) =>
            updateVoucher.mutate(
              {
                id: voucher.id,
                body: toBody(v, voucher),
              },
              { onSuccess: () => setEditing(false) },
            )
          }
        >
          {(form) => (
            <>
              <VoucherFields
                form={form}
                codeLabel="Voucher code"
                isPlatform={isPlatform}
                isUsed={voucher.used_count > 0}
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
          startsAt={voucher.starts_at}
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
      </p>
      <p className="text-muted-foreground">
        {formatDate(voucher.starts_at)} to {formatDate(voucher.expires_at)}
      </p>
    </ListRow>
  );
};

const SellerVouchersRoute = () => {
  const user = useUser().data;
  // The reason an admin has no seller filter is because admins manage the vouchers of the platform and of every shop.
  const vouchersQuery = useVouchers({
    sellerId: user?.is_admin ? undefined : user?.id,
    queryConfig: { enabled: !!user },
  });
  const createVoucher = useCreateVoucher();
  const notify = useNotifications((s) => s.addNotification);
  const [created, setCreated] = useState(0);
  const isPlatform = !!user?.is_admin;
  const title = isPlatform ? 'Vouchers for every shop' : 'Seller vouchers';
  const vouchers = vouchersQuery.data?.items ?? [];

  return (
    <ContentLayout title={title}>
      <Head title={title} />
      <div className="grid gap-6 lg:grid-cols-3">
        <FormPanel key={created} title="Create voucher" openLabel="New voucher">
          <Form
            schema={voucherSchema}
            options={{
              defaultValues: {
                discount_type: 'amount',
                starts_at: toLocalInput(new Date()),
                expires_at: toLocalInput(inDays(30)),
              },
            }}
            onSubmit={(v) =>
              createVoucher.mutate(toBody(v), {
                onSuccess: () => {
                  notify({
                    type: 'success',
                    title: 'Voucher created',
                    message: isPlatform
                      ? 'Buyers of every shop see it at checkout.'
                      : 'Buyers see it in your shop and at checkout.',
                  });
                  setCreated((n) => n + 1);
                },
              })
            }
          >
            {(form) => (
              <>
                <VoucherFields
                  form={form}
                  codeLabel="Code"
                  isPlatform={isPlatform}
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
            isError={vouchersQuery.isLoadingError}
            onRetry={() => vouchersQuery.refetch()}
            loadingLabel="Loading vouchers"
            errorMessage="Could not load this list."
            skeletonClassName="h-16 w-full"
            skeletonCount={2}
          />
          {vouchers.length === 0 &&
            !vouchersQuery.isLoading &&
            !vouchersQuery.isLoadingError && (
              <EmptyState
                icon={Ticket}
                title="No vouchers yet"
                hint={
                  isPlatform
                    ? 'Create a voucher. Buyers of every shop see it at checkout.'
                    : 'Create a voucher. Buyers with your products in the cart see it at checkout.'
                }
              />
            )}
        </section>
      </div>
    </ContentLayout>
  );
};

export default SellerVouchersRoute;
