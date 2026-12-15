import { useQuery, useQueryClient } from '@tanstack/react-query';
import { ArrowLeft, MessageCircle, Search, Send } from 'lucide-react';
import { lazy, Suspense, type FormEvent, useEffect, useRef, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { CatalogImage } from '../../shared/components/Media';
import { Notice } from '../../shared/components/Notice';
import { LoadingRows } from '../../shared/components/DashboardSkeleton';
import { privateQueryOptions } from '../../shared/hooks/usePrivate';
import { ApiError, api } from '../../shared/lib/api';
import { WorkspacePageHeading } from './WorkspacePageHeading';

const InvestorConversation = lazy(() =>
  import('../expansion/ExpansionWorkspace').then((module) => ({ default: module.DiscussionRoom })),
);

type ChatSession = { token: string; accountID: string };
type Partner = {
  id: string;
  name: string;
  image_id: string | null;
  can_send: boolean;
  last_message: string | null;
  last_at: string | null;
  unread: number;
};
type Message = { id: string; body: string; created_at: string; is_mine: boolean };
type Thread = { can_send: boolean; messages: Message[] };
type InvestorThread = {
  id: string;
  title: string;
  investor_name?: string;
  is_owner: boolean;
  created_at: string;
  last_message: { body: string; created_at: string } | null;
  unread: number;
};

const time = new Intl.DateTimeFormat('id-ID', { hour: '2-digit', minute: '2-digit' });
const date = new Intl.DateTimeFormat('id-ID', { day: 'numeric', month: 'short' });

function PartnerConversation({ partner, token, accountID }: ChatSession & { partner: Partner }) {
  const query = useQueryClient();
  const path = '/chat/partners/' + partner.id;
  const thread = useQuery({
    ...privateQueryOptions<Thread>(path + '/messages', token, accountID),
    staleTime: 8_000,
    refetchInterval: 8_000,
    refetchIntervalInBackground: false,
  });
  const [text, setText] = useState('');
  const [pending, setPending] = useState(false);
  const [loadingOlder, setLoadingOlder] = useState(false);
  const [older, setOlder] = useState<Message[]>([]);
  const [endOfHistory, setEndOfHistory] = useState(false);
  const [error, setError] = useState('');
  const list = useRef<HTMLDivElement>(null);
  const lastRead = useRef('');
  const retryKey = useRef<{ body: string; key: string } | null>(null);
  const newest = thread.data?.messages.at(-1)?.id;
  const latest = thread.data?.messages ?? [];
  const loadedMessages = [
    ...new Map([...older, ...latest].map((message) => [message.id, message])).values(),
  ];

  useEffect(() => {
    if (list.current) list.current.scrollTop = list.current.scrollHeight;
  }, [newest]);

  useEffect(() => {
    if (!newest || lastRead.current === newest || !document.hasFocus()) return;
    lastRead.current = newest;
    void api(path + '/read', { method: 'POST', body: { through: newest }, token })
      .then(() => {
        void query.invalidateQueries({ queryKey: ['trade', accountID, '/chat/partners'] });
        void query.invalidateQueries({ queryKey: ['trade', accountID, '/chat/unread'] });
      })
      .catch(() => {
        lastRead.current = '';
      });
  }, [accountID, newest, path, query, thread.dataUpdatedAt, token]);

  async function loadOlder() {
    const first = loadedMessages[0];
    if (!first || loadingOlder) return;
    setLoadingOlder(true);
    setError('');
    try {
      const response = await api<Thread>(path + '/messages?before=' + first.id, { token });
      const height = list.current?.scrollHeight ?? 0;
      setOlder((current) => [...response.data.messages, ...current]);
      setEndOfHistory(response.data.messages.length < 60);
      requestAnimationFrame(() => {
        if (list.current) list.current.scrollTop += list.current.scrollHeight - height;
      });
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Riwayat pesan belum dapat dimuat.');
    } finally {
      setLoadingOlder(false);
    }
  }

  async function send(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const body = text.trim();
    if (!body || pending) return;
    setError('');
    setPending(true);
    if (retryKey.current?.body !== body) retryKey.current = { body, key: crypto.randomUUID() };
    try {
      const { data } = await api<Message>(path + '/messages', {
        method: 'POST',
        body: { body },
        token,
        key: retryKey.current.key,
      });
      query.setQueryData<Thread>(['trade', accountID, path + '/messages'], (current) =>
        current && !current.messages.some((message) => message.id === data.id)
          ? { ...current, messages: [...current.messages, data] }
          : current,
      );
      retryKey.current = null;
      setText('');
      void query.invalidateQueries({ queryKey: ['trade', accountID, '/chat/partners'] });
      void thread.refetch();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Pesan belum terkirim.');
    } finally {
      setPending(false);
    }
  }

  return (
    <section
      className="chat-conversation"
      aria-label={'Percakapan dengan ' + partner.name}
    >
      <header className="chat-thread-header">
        <Link
          className="chat-mobile-back icon-button"
          to="/app/chat"
          aria-label="Kembali ke daftar chat"
        >
          <ArrowLeft
            size={19}
            aria-hidden="true"
          />
        </Link>
        <CatalogImage
          kind="profile"
          imageID={partner.image_id}
          className="chat-avatar"
          fallback={partner.name.charAt(0).toUpperCase()}
        />
        <div>
          <h2>{partner.name}</h2>
          <p>
            {(thread.data?.can_send ?? partner.can_send) ? 'Mitra aktif' : 'Kemitraan berakhir'}
          </p>
        </div>
      </header>
      <div
        className="chat-transcript"
        ref={list}
        role="log"
        aria-label="Riwayat pesan"
      >
        {thread.isPending && <Notice>Memuat percakapan…</Notice>}
        {thread.isError && (
          <Notice error>
            Percakapan belum dapat dimuat.{' '}
            <button
              type="button"
              onClick={() => void thread.refetch()}
            >
              Coba lagi
            </button>
          </Notice>
        )}
        {thread.data && latest.length === 0 && (
          <p className="chat-thread-empty">Belum ada pesan. Mulai dengan menyapa mitra Anda.</p>
        )}
        {latest.length >= 60 && !endOfHistory && (
          <button
            className="button ghost chat-older"
            type="button"
            disabled={loadingOlder}
            onClick={() => void loadOlder()}
          >
            {loadingOlder ? 'Memuat…' : 'Pesan sebelumnya'}
          </button>
        )}
        {loadedMessages.map((message) => (
          <div
            className={message.is_mine ? 'chat-message mine' : 'chat-message'}
            key={message.id}
          >
            <p>{message.body}</p>
            <time
              dateTime={message.created_at}
              title={date.format(new Date(message.created_at))}
            >
              {time.format(new Date(message.created_at))}
            </time>
          </div>
        ))}
      </div>
      {error && <Notice error>{error}</Notice>}
      {thread.data?.can_send ? (
        <form
          className="chat-compose"
          onSubmit={(event) => void send(event)}
        >
          <textarea
            aria-label="Pesan"
            placeholder="Tulis pesan…"
            rows={1}
            maxLength={1200}
            value={text}
            disabled={pending}
            onChange={(event) => setText(event.target.value)}
            onKeyDown={(event) => {
              if (event.key === 'Enter' && !event.shiftKey && !event.nativeEvent.isComposing) {
                event.preventDefault();
                event.currentTarget.form?.requestSubmit();
              }
            }}
          />
          <button
            type="submit"
            className="button primary"
            disabled={pending || !text.trim()}
            aria-label="Kirim pesan"
          >
            <Send
              size={18}
              aria-hidden="true"
            />
          </button>
        </form>
      ) : (
        thread.data && (
          <p className="chat-read-only">Riwayat tetap tersedia. Pengiriman pesan sudah ditutup.</p>
        )
      )}
    </section>
  );
}

export function ChatWorkspace({ token, accountID }: ChatSession) {
  const [params] = useSearchParams();
  const [search, setSearch] = useState('');
  const investorMode = params.get('jenis') === 'investor';
  const selectedID = params.get('mitra');
  const selectedDiscussion = params.get('diskusi');
  const partners = useQuery({
    ...privateQueryOptions<Partner[]>('/chat/partners', token, accountID),
    enabled: !investorMode,
    staleTime: 15_000,
    refetchInterval: 15_000,
    refetchIntervalInBackground: false,
  });
  const investors = useQuery({
    ...privateQueryOptions<InvestorThread[]>('/expansion/discussions', token, accountID),
    enabled: investorMode,
    staleTime: 15_000,
    refetchInterval: 15_000,
    refetchIntervalInBackground: false,
  });
  const partner = partners.data?.find((candidate) => candidate.id === selectedID);
  const discussions = investors.data
    ?.filter((thread) => thread.is_owner)
    .sort((a, b) =>
      (b.last_message?.created_at ?? b.created_at).localeCompare(
        a.last_message?.created_at ?? a.created_at,
      ),
    );
  const discussion = investorMode
    ? discussions?.find((item) => item.id === selectedDiscussion)
    : undefined;
  const list = investorMode ? investors : partners;
  const term = search.trim().toLocaleLowerCase('id-ID');
  const visiblePartners = partners.data?.filter((item) =>
    (item.name + ' ' + (item.last_message ?? '')).toLocaleLowerCase('id-ID').includes(term),
  );
  const visibleDiscussions = discussions?.filter((thread) =>
    ((thread.investor_name ?? '') + ' ' + thread.title + ' ' + (thread.last_message?.body ?? ''))
      .toLocaleLowerCase('id-ID')
      .includes(term),
  );
  const unavailable =
    investorMode && list.error instanceof ApiError && [403, 503].includes(list.error.status);

  return (
    <>
      <WorkspacePageHeading>
        <h1>Chat</h1>
        <p>Percakapan dengan mitra UMKM dan calon investor.</p>
      </WorkspacePageHeading>
      <nav
        className="workspace-section-nav"
        aria-label="Jenis percakapan"
      >
        <Link
          to="/app/chat"
          aria-current={!investorMode ? 'page' : undefined}
        >
          Mitra UMKM
        </Link>
        <Link
          to="/app/chat?jenis=investor"
          aria-current={investorMode ? 'page' : undefined}
        >
          Investor
        </Link>
      </nav>
      <div className={partner || discussion ? 'chat-inbox has-thread' : 'chat-inbox'}>
        <section
          className="chat-inbox-list"
          aria-label="Daftar percakapan"
        >
          <label className="chat-search">
            <Search
              size={16}
              aria-hidden="true"
            />
            <span className="sr-only">Cari percakapan</span>
            <input
              type="search"
              placeholder="Cari percakapan…"
              value={search}
              onChange={(event) => setSearch(event.target.value)}
            />
          </label>
          {term &&
            (investorMode ? visibleDiscussions?.length === 0 : visiblePartners?.length === 0) && (
              <p className="chat-thread-empty">Percakapan tidak ditemukan.</p>
            )}
          {list.isPending && <LoadingRows />}
          {list.isError && !unavailable && (
            <Notice error>
              Daftar chat belum dapat dimuat.{' '}
              <button
                type="button"
                onClick={() => void list.refetch()}
              >
                Coba lagi
              </button>
            </Notice>
          )}
          {unavailable && (
            <p className="chat-thread-empty">Diskusi investor belum tersedia untuk akun ini.</p>
          )}
          {!investorMode && partners.data?.length === 0 && (
            <p className="chat-thread-empty">Mitra aktif akan muncul di sini.</p>
          )}
          {investorMode && discussions?.length === 0 && (
            <p className="chat-thread-empty">Belum ada diskusi dengan calon investor.</p>
          )}
          {investorMode
            ? visibleDiscussions?.map((thread) => (
                <Link
                  className="chat-list-row"
                  key={thread.id}
                  to={'?jenis=investor&diskusi=' + thread.id}
                  aria-current={discussion?.id === thread.id ? 'page' : undefined}
                >
                  <span className="chat-avatar">
                    <MessageCircle
                      size={18}
                      aria-hidden="true"
                    />
                  </span>
                  <span className="chat-row-copy">
                    <strong>{thread.investor_name || 'Calon investor'}</strong>
                    <span>{thread.last_message?.body || 'Buka diskusi simulasi'}</span>
                  </span>
                  <span className="chat-row-meta">
                    {thread.last_message && (
                      <time dateTime={thread.last_message.created_at}>
                        {date.format(new Date(thread.last_message.created_at))}
                      </time>
                    )}
                    {thread.unread > 0 && (
                      <span
                        className="chat-count"
                        aria-label={thread.unread + ' pesan belum dibaca'}
                      >
                        {thread.unread > 99 ? '99+' : thread.unread}
                      </span>
                    )}
                  </span>
                </Link>
              ))
            : visiblePartners?.map((item) => (
                <Link
                  className="chat-list-row"
                  key={item.id}
                  to={'?mitra=' + item.id}
                  aria-current={partner?.id === item.id ? 'page' : undefined}
                >
                  <CatalogImage
                    kind="profile"
                    imageID={item.image_id}
                    className="chat-avatar"
                    fallback={item.name.charAt(0).toUpperCase()}
                  />
                  <span className="chat-row-copy">
                    <strong>{item.name}</strong>
                    <span>{item.last_message || 'Mulai percakapan'}</span>
                  </span>
                  <span className="chat-row-meta">
                    {item.last_at && (
                      <time dateTime={item.last_at}>{date.format(new Date(item.last_at))}</time>
                    )}
                    {item.unread > 0 && (
                      <span
                        className="chat-count"
                        aria-label={item.unread + ' pesan belum dibaca'}
                      >
                        {item.unread > 99 ? '99+' : item.unread}
                      </span>
                    )}
                  </span>
                </Link>
              ))}
        </section>
        {partner ? (
          <PartnerConversation
            key={partner.id}
            partner={partner}
            token={token}
            accountID={accountID}
          />
        ) : discussion ? (
          <section
            className="chat-conversation"
            aria-label={discussion.title}
          >
            <header className="chat-thread-header">
              <Link
                className="chat-mobile-back icon-button"
                to="/app/chat?jenis=investor"
                aria-label="Kembali ke daftar chat investor"
              >
                <ArrowLeft
                  size={19}
                  aria-hidden="true"
                />
              </Link>
              <div>
                <h2>{discussion.investor_name || 'Calon investor'}</h2>
                <p>{discussion.title}</p>
              </div>
            </header>
            <div className="chat-investor-body">
              <Suspense fallback={<Notice>Memuat diskusi…</Notice>}>
                <InvestorConversation
                  key={discussion.id}
                  id={discussion.id}
                  token={token}
                  accountID={accountID}
                  inbox
                />
              </Suspense>
            </div>
          </section>
        ) : (
          <div className="chat-inbox-empty">
            <MessageCircle
              size={28}
              aria-hidden="true"
            />
            <p>
              {selectedID && partners.isSuccess
                ? 'Percakapan ini tidak tersedia.'
                : 'Pilih percakapan untuk melihat pesan.'}
            </p>
          </div>
        )}
      </div>
    </>
  );
}
