import { useQuery } from '@tanstack/react-query';

import { apiGet } from '@/lib/api-client';
import { Shop } from '@/types/api';

export const getShop = (sellerId: number) =>
  apiGet<Shop>(`/api/users/${sellerId}/shop`);

export function useShop(sellerId: number) {
  return useQuery({
    queryKey: ['shop', sellerId],
    queryFn: () => getShop(sellerId),
    enabled: !!sellerId,
  });
}
