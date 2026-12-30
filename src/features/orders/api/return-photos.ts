import { useMutation, useQueryClient } from '@tanstack/react-query';

import { useNotifications } from '@/components/ui/notifications';
import { env } from '@/config/env';
import { api } from '@/lib/api-client';
import { shrinkPhoto } from '@/utils/shrink-photo';

import { changeReturn } from './orders';

export const MAX_RETURN_PHOTOS = 5;

export const returnPhotoUrl = (orderId: number, id: number) =>
  `${env.API_URL}/api/orders/${orderId}/return/photos/${id}`;

const addPhoto = async (orderId: number, file: File) => {
  const form = new FormData();
  form.append('file', await shrinkPhoto(file), 'photo.jpg');
  return api.post(`/api/orders/${orderId}/return/photos`, form, {
    timeout: 60_000,
  });
};

type ReturnInput = {
  // The reason the request is optional is because a buyer can add photos to a request that is already open.
  request?: { reason: string; detail: string };
  photos: File[];
};

export const useSendReturn = (orderId: number) => {
  const queryClient = useQueryClient();
  const notify = useNotifications((s) => s.addNotification);
  return useMutation({
    mutationFn: async ({ request, photos }: ReturnInput) => {
      if (request)
        await changeReturn({
          orderId,
          action: { step: 'request', ...request },
        });
      let failed = 0;
      for (const photo of photos)
        await addPhoto(orderId, photo).catch(() => failed++);
      return failed;
    },
    onSuccess: (failed) => {
      if (failed)
        notify({
          type: 'warning',
          title: 'A photo is missing',
          message: `We could not save ${failed} of your photos. Add them again.`,
        });
    },
    onSettled: () =>
      Promise.all(
        [['orders'], ['order'], ['shipment']].map((queryKey) =>
          queryClient.invalidateQueries({ queryKey }),
        ),
      ),
  });
};
