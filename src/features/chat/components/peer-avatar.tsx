import { ChatPeer } from '@/types/api';
import { cn } from '@/utils/cn';

export const peerName = (peer: ChatPeer) =>
  peer.name || peer.username || `User #${peer.id}`;

// The reason an admin sees the username is because two users can have the same name.
export const peerFullName = (peer: ChatPeer) =>
  peer.username ? `${peerName(peer)} (@${peer.username})` : peerName(peer);

type PeerAvatarProps = { peer: ChatPeer; className?: string };

export const PeerAvatar = ({ peer, className }: PeerAvatarProps) =>
  peer.avatar_url ? (
    <img
      src={peer.avatar_url}
      alt=""
      className={cn('size-10 shrink-0 rounded-full object-cover', className)}
    />
  ) : (
    <span
      aria-hidden="true"
      className={cn(
        'flex size-10 shrink-0 items-center justify-center rounded-full bg-primary text-sm font-semibold text-primary-foreground',
        className,
      )}
    >
      {peerName(peer).charAt(0).toUpperCase()}
    </span>
  );
