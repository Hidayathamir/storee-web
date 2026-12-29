import {
  useInfiniteQuery,
  useMutation,
  useQuery,
  useQueryClient,
} from '@tanstack/react-query';

import { apiGet, apiPost, apiPut } from '@/lib/api-client';
import { Chat, ChatThread, ConversationPage } from '@/types/api';

// The reason polling slows down after an error is because every failed request shows an error message to the user.
const every = (ms: number) => (query: { state: { status: string } }) =>
  query.state.status === 'error' ? 60_000 : ms;

export const getConversations = (beforeId: number) =>
  apiGet<ConversationPage>('/api/chats', { before_id: beforeId || undefined });
export function useConversations() {
  return useInfiniteQuery({
    queryKey: ['chats', 'list'],
    queryFn: ({ pageParam }) => getConversations(pageParam),
    initialPageParam: 0,
    getNextPageParam: (last) =>
      last.has_more ? last.items.at(-1)?.last_chat.id : undefined,
    staleTime: 0,
    refetchInterval: every(10_000),
  });
}

export const getThread = (peerId: number, beforeId: number) =>
  apiGet<ChatThread>(`/api/chats/${peerId}`, {
    before_id: beforeId || undefined,
  });
export function useThread(peerId: number) {
  return useInfiniteQuery({
    queryKey: ['chats', 'thread', peerId],
    queryFn: ({ pageParam }) => getThread(peerId, pageParam),
    initialPageParam: 0,
    getNextPageParam: (last) =>
      last.has_more ? last.items.at(-1)?.id : undefined,
    staleTime: 0,
    // The reason a longer chat asks less often is because every open page is one more request.
    refetchInterval: (query) =>
      every(4_000 * (query.state.data?.pages.length ?? 1))(query),
  });
}

export const getUnreadChats = () =>
  apiGet<{ unread_count: number }>('/api/chats/unread-count');
export function useUnreadChats() {
  return useQuery({
    queryKey: ['chats', 'unread'],
    queryFn: getUnreadChats,
    refetchInterval: every(15_000),
  });
}

export type SendChatInput = {
  recipient_id: number;
  content: string;
  client_message_id: string;
  product_id?: number;
};
export const sendChat = (data: SendChatInput) =>
  apiPost<Chat>('/api/chats', data);
export function useSendChat() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: sendChat,
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['chats'] });
    },
  });
}

export const markChatRead = ({
  peerId,
  upToId,
}: {
  peerId: number;
  upToId: number;
}) => apiPut<boolean>(`/api/chats/${peerId}/read`, { up_to_id: upToId });
export function useMarkChatRead() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: markChatRead,
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['chats', 'list'] });
      queryClient.invalidateQueries({ queryKey: ['chats', 'unread'] });
    },
  });
}
