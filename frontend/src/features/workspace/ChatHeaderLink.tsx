import { useQuery } from '@tanstack/react-query';
import { MessageCircle } from 'lucide-react';
import { NavLink } from 'react-router-dom';
import { privateQueryOptions } from '../../shared/hooks/usePrivate';

type Unread = { partners: number; investor: number };

export function ChatHeaderLink({ token, accountID }: { token: string; accountID: string }) {
  const count = useQuery({
    ...privateQueryOptions<Unread>('/chat/unread', token, accountID),
    refetchInterval: 20_000,
  });
  const unread = (count.data?.partners ?? 0) + (count.data?.investor ?? 0);
  return (
    <NavLink
      className="icon-button workspace-bell workspace-chat-link"
      to="/app/chat"
      title="Chat"
      aria-label={unread ? 'Chat, ' + unread + ' pesan belum dibaca' : 'Chat'}
    >
      <MessageCircle
        size={19}
        aria-hidden="true"
      />
      {unread > 0 && (
        <span
          className="chat-unread-badge"
          aria-hidden="true"
        >
          {unread > 99 ? '99+' : unread}
        </span>
      )}
    </NavLink>
  );
}
