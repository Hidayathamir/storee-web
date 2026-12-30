import {
  useInfiniteQuery,
  useMutation,
  useQuery,
  useQueryClient,
} from '@tanstack/react-query';

import { apiGet, apiPost } from '@/lib/api-client';
import { ListResponse, Payout, SellerBalance } from '@/types/api';

// The reason the key starts with orders is because every order change can move money, and it refreshes that key.
export function useSellerBalance() {
  return useQuery({
    queryKey: ['orders', 'balance'],
    queryFn: () => apiGet<SellerBalance>('/api/orders/_balance'),
  });
}

export function usePayouts() {
  return useInfiniteQuery({
    queryKey: ['payouts'],
    queryFn: ({ pageParam }) =>
      apiGet<ListResponse<Payout>>('/api/payouts', {
        cursor: pageParam || undefined,
      }),
    initialPageParam: '',
    getNextPageParam: (last) => (last.has_more ? last.next_cursor : undefined),
    staleTime: 0,
  });
}

export type PayoutInput = {
  request_id: string;
  amount: number;
} & (
  | { bank_name: string; account_number: string; account_name: string }
  | { from_payout_id: number }
);
export function useCreatePayout() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (input: PayoutInput) => apiPost<Payout>('/api/payouts', input),
    // The reason a failure loads the data too is because a lost answer can hide a payout that was made.
    onSettled: () =>
      Promise.all(
        [['payouts'], ['orders', 'balance']].map((queryKey) =>
          queryClient.invalidateQueries({ queryKey }),
        ),
      ),
  });
}
