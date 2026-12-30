import { User2 } from 'lucide-react';

export const UserPhoto = ({ url }: { url?: string }) =>
  url ? (
    <img src={url} alt="" className="size-8 rounded-full object-cover" />
  ) : (
    <User2 className="size-6" aria-hidden="true" />
  );
