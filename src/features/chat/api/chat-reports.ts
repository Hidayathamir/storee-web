import {
  useInfiniteQuery,
  useMutation,
  useQuery,
  useQueryClient,
} from '@tanstack/react-query';

import { env } from '@/config/env';
import { apiGet, apiPost, apiPut } from '@/lib/api-client';
import { ChatReport, ChatReportDetail, ChatReportPage } from '@/types/api';

export const REPORT_REASONS = [
  { value: 'spam', label: 'Spam' },
  { value: 'fraud', label: 'Fraud' },
  { value: 'abuse', label: 'Insults or threats' },
  { value: 'other', label: 'Other' },
];
export const reasonLabel = (reason: string) =>
  REPORT_REASONS.find((r) => r.value === reason)?.label ?? reason;

export const reportChat = ({
  peerId,
  ...data
}: {
  peerId: number;
  reason: string;
  note: string;
}) => apiPost<ChatReport>(`/api/chats/${peerId}/reports`, data);
export function useReportChat() {
  return useMutation({ mutationFn: reportChat });
}

export const getChatReports = (resolved: boolean, beforeId: number) =>
  apiGet<ChatReportPage>('/api/chats/_reports', {
    resolved,
    before_id: beforeId || undefined,
  });
export function useChatReports(resolved: boolean) {
  return useInfiniteQuery({
    queryKey: ['chat-reports', 'list', resolved],
    queryFn: ({ pageParam }) => getChatReports(resolved, pageParam),
    initialPageParam: 0,
    getNextPageParam: (last) =>
      last.has_more ? last.items.at(-1)?.id : undefined,
    staleTime: 0,
  });
}

export const getChatReport = (id: number) =>
  apiGet<ChatReportDetail>(`/api/chats/_reports/${id}`);
export function useChatReport(id: number) {
  return useQuery({
    queryKey: ['chat-reports', 'detail', id],
    queryFn: () => getChatReport(id),
  });
}

export const reportPhotoUrl = (reportId: number, chatId: number) =>
  `${env.API_URL}/api/chats/_reports/${reportId}/photos/${chatId}`;

export const resolveChatReport = (id: number) =>
  apiPut<boolean>(`/api/chats/_reports/${id}/resolve`);
export function useResolveChatReport() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: resolveChatReport,
    onSuccess: () =>
      queryClient.invalidateQueries({ queryKey: ['chat-reports'] }),
  });
}
