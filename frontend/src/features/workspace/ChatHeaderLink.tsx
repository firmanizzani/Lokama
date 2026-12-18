import { useQuery } from '@tanstack/react-query';
import { MessageCircle } from 'lucide-react';
import { NavLink, useLocation, useNavigate } from 'react-router-dom';
import { privateQueryOptions } from '../../shared/hooks/usePrivate';

type Unread = { partners: number; investor: number };

export function ChatHeaderLink({ token, accountID }: { token: string; accountID: string }) {
  const location = useLocation();
  const navigate = useNavigate();
  const count = useQuery({
    ...privateQueryOptions<Unread>('/chat/unread', token, accountID),
    refetchInterval: 20_000,
  });
  const unread = (count.data?.partners ?? 0) + (count.data?.investor ?? 0);
  const active = location.pathname === '/app/chat' || location.pathname.startsWith('/app/chat/');
  return (
    <NavLink
      className="icon-button workspace-bell workspace-chat-link"
      to="/app/chat"
      title={active ? 'Tutup chat' : 'Chat'}
      aria-label={
        active
          ? 'Tutup chat'
          : unread
            ? 'Chat, ' + unread + ' pesan belum dibaca'
            : 'Chat'
      }
      onClick={(event) => {
        if (!active) return;
        event.preventDefault();
        const canGoBack =
          typeof window.history.state?.idx === 'number'
            ? window.history.state.idx > 0
            : window.history.length > 1;
        if (canGoBack) {
          navigate(-1);
        } else {
          navigate('/app', { replace: true });
        }
      }}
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
