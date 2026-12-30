import { useQuery } from '@tanstack/react-query';
import type { UseFormReturn } from 'react-hook-form';
import { z } from 'zod';

import { Input, Select, Textarea } from '@/components/ui/form';

export const addressSchema = z.object({
  recipient_name: z.string().min(1, 'Required'),
  phone: z
    .string()
    .transform((value) => value.replace(/[\s().-]/g, ''))
    .pipe(
      z
        .string()
        .regex(/^(\+62|62|0)\d{8,12}$/, 'Use a number like 081234567890'),
    ),
  label: z.enum(['home', 'office', 'other']),
  province: z.string().min(1, 'Required'),
  city: z.string().min(1, 'Required'),
  district: z.string().min(1, 'Required'),
  postal_code: z.string().regex(/^\d{5}$/, 'Use 5 digits'),
  detail: z.string().min(1, 'Required'),
});
type AddressValues = z.infer<typeof addressSchema>;
type Regions = Record<string, Record<string, string[]>>;

// The reason the list loads on demand is because it is large, and only this form needs it.
const useRegions = () =>
  useQuery({
    queryKey: ['regions'],
    queryFn: async (): Promise<Regions> =>
      (await import('../regions.json')).default,
    staleTime: Infinity,
  }).data ?? {};

const toOptions = (names: string[], current: string, placeholder: string) => [
  { label: placeholder, value: '' },
  // The reason the saved name stays in the list is because old addresses have names that the buyer typed.
  ...(current && !names.includes(current) ? [current, ...names] : names).map(
    (name) => ({ label: name, value: name }),
  ),
];

export const AddressFields = ({
  register,
  formState: { errors },
  watch,
  setValue,
}: UseFormReturn<AddressValues>) => {
  const regions = useRegions();
  const [province, city, district] = watch(['province', 'city', 'district']);
  const cities = regions[province] ?? {};
  return (
    <>
      <Input
        autoComplete="name"
        label="Recipient name"
        registration={register('recipient_name')}
        error={errors.recipient_name}
      />
      <Input
        type="tel"
        autoComplete="tel"
        label="Phone"
        registration={register('phone')}
        error={errors.phone}
      />
      <Select
        label="Province"
        registration={register('province', {
          onChange: () => {
            setValue('city', '');
            setValue('district', '');
          },
        })}
        error={errors.province}
        options={toOptions(Object.keys(regions), province, 'Choose a province')}
      />
      <Select
        label="City"
        registration={register('city', {
          onChange: () => setValue('district', ''),
        })}
        error={errors.city}
        options={toOptions(
          Object.keys(cities),
          city,
          province ? 'Choose a city' : 'Choose the province first',
        )}
      />
      <Select
        label="District"
        registration={register('district')}
        error={errors.district}
        options={toOptions(
          cities[city] ?? [],
          district,
          city ? 'Choose a district' : 'Choose the city first',
        )}
      />
      <Input
        inputMode="numeric"
        autoComplete="postal-code"
        label="Postal code"
        registration={register('postal_code')}
        error={errors.postal_code}
      />
      <Textarea
        label="Full address detail"
        placeholder="Street, house number, building"
        registration={register('detail')}
        error={errors.detail}
      />
      <Select
        label="Label"
        registration={register('label')}
        error={errors.label}
        options={[
          { label: 'Home', value: 'home' },
          { label: 'Office', value: 'office' },
          { label: 'Other', value: 'other' },
        ]}
      />
    </>
  );
};
