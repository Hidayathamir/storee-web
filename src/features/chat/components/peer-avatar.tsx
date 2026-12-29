import { ChatPeer } from '@/types/api';

export const peerName = (peer: ChatPeer) =>
  peer.name || peer.username || `User #${peer.id}`;

// The reason an admin sees the username is because two users can have the same name.
export const peerFullName = (peer: ChatPeer) =>
  peer.username ? `${peerName(peer)} (@${peer.username})` : peerName(peer);

export const PeerAvatar = ({ peer }: { peer: ChatPeer }) =>
  peer.avatar_url ? (
    <img
      src={peer.avatar_url}
      alt=""
      className="size-10 shrink-0 rounded-full object-cover"
    />
  ) : (
    <span
      aria-hidden="true"
      className="flex size-10 shrink-0 items-center justify-center rounded-full bg-primary text-sm font-semibold text-primary-foreground"
    >
      {peerName(peer).charAt(0).toUpperCase()}
    </span>
  );
