import { type FormEvent, type ReactNode, useEffect, useRef, useState } from 'react';
import { ArrowRight, Bookmark, CalendarDays, CircleHelp, ClipboardList, FileText, History, LayoutDashboard, LogOut, MessageSquare, Search, Settings, Trash2, UserRound } from 'lucide-react';
import { Link, NavLink, useLocation, useParams } from 'react-router-dom';
import { money } from './api';
import { BrandIcon } from './brand';
import { BrowseStatus } from './discovery';
import { Notice } from './app';
import { supabase } from './session';
import { usePrivate } from './trade';
import './investor.css';

const base = '/mitra-modal';
const navigation = [
  ['', 'Ringkasan', LayoutDashboard], ['/minat', 'Minat Kemitraan', ClipboardList],
  ['/laporan', 'Akses Laporan', FileText], ['/diskusi', 'Ruang Diskusi', MessageSquare],
  ['/pertemuan', 'Jadwal Pertemuan', CalendarDays], ['/riwayat', 'Riwayat Penjajakan', History],
  ['/pengaturan', 'Pengaturan', Settings],
] as const;

type WatchedPlan = { id: string; title: string; business_name: string; city: string; funding_need: number };
type Summary = {
  id: string; title: string; business_name: string; status: string; created_at: string; plan_id: string;
  last_message?: { body: string; created_at: string };
  meetings: { id: string; meeting_at: string; body: string }[];
  access: { id: string; status: string; purpose: string; expires_at?: string }[];
  outcome?: { outcome: string; note: string };
};
const labels: Record<string, string> = {
  open: 'Diskusi aktif', closed: 'Ditutup', requested: 'Menunggu persetujuan',
  approved: 'Diizinkan', rejected: 'Ditolak', revoked: 'Dicabut', expired: 'Kedaluwarsa',
  further_review: 'Kajian lanjutan', needs_revision: 'Perlu revisi',
};
const date = new Intl.DateTimeFormat('id-ID', { dateStyle: 'medium', timeStyle: 'short' });
const shortDate = (value: string) => date.format(new Date(value));
const discussionPath = (id: string) => base + '/diskusi/' + id;

function watchKey(accountID: string) { return 'lokama:watchlist:' + accountID; }
function readWatchlist(accountID: string): WatchedPlan[] {
  try {
    const saved = JSON.parse(localStorage.getItem(watchKey(accountID)) ?? '[]');
    return Array.isArray(saved) ? saved.filter(item => item && typeof item.id === 'string' && typeof item.title === 'string') : [];
  } catch { return []; }
}
function saveWatchlist(accountID: string, plans: WatchedPlan[]) {
  try { localStorage.setItem(watchKey(accountID), JSON.stringify(plans)); return true; }
  catch { return false; }
}
export function WatchPlanButton({ accountID, plan }: { accountID: string; plan: WatchedPlan }) {
  const [failure, setFailure] = useState(false);
  const [watched, setWatched] = useState(() => readWatchlist(accountID).some(item => item.id === plan.id));
  function toggle() {
    const current = readWatchlist(accountID);
    const exists = current.some(item => item.id === plan.id);
    const saved = saveWatchlist(accountID, exists ? current.filter(item => item.id !== plan.id) : [...current, plan]);
    setFailure(!saved);
    if (saved) setWatched(!exists);
  }
  return <><button className="button outline" type="button" aria-pressed={watched} onClick={toggle}>
    <Bookmark size={16} aria-hidden="true"/>{watched ? 'Tersimpan di pantauan' : 'Simpan ke pantauan'}
  </button>{failure && <Notice error>Daftar pantauan tidak dapat disimpan di browser ini.</Notice>}</>;
}

function Panel({ title, children, anchor, action }: { title: string; children: ReactNode; anchor?: string; action?: ReactNode }) {
  return <section className="investor-panel" id={anchor} aria-label={title}>
    <div className="investor-panel-heading"><h2>{title}</h2>{action}</div>{children}
  </section>;
}
function Empty({ children }: { children: ReactNode }) { return <p className="investor-empty">{children}</p>; }
function Status({ status }: { status: string }) {
  return <span className="investor-status" data-state={status}>{labels[status] ?? status}</span>;
}
function Row({ title, subtitle, caption, action }: { title: string; subtitle?: string; caption?: ReactNode; action: ReactNode }) {
  return <li className="investor-row"><div><strong>{title}</strong>{subtitle && <p>{subtitle}</p>}</div>{caption}<div className="investor-row-action">{action}</div></li>;
}

function MeetingCalendar({ dates, selected, onSelect }: { dates: string[]; selected: string; onSelect: (day: string) => void }) {
  const [month, setMonth] = useState(() => { const now = new Date(); return new Date(now.getFullYear(), now.getMonth(), 1); });
  const year = month.getFullYear(), index = month.getMonth();
  const days = new Date(year, index + 1, 0).getDate();
  const offset = (month.getDay() + 6) % 7;
  const marked = new Set(dates.map(dayKey));
  return <Panel title="Kalender pertemuan">
    <div className="investor-calendar">
      <div className="investor-calendar-controls">
        <button type="button" aria-label="Bulan sebelumnya" onClick={() => setMonth(new Date(year, index - 1, 1))}>‹</button>
        <strong aria-live="polite">{month.toLocaleDateString('id-ID', { month: 'long', year: 'numeric' })}</strong>
        <button type="button" aria-label="Bulan berikutnya" onClick={() => setMonth(new Date(year, index + 1, 1))}>›</button>
      </div>
      <div className="investor-calendar-grid">
        {['Sen','Sel','Rab','Kam','Jum','Sab','Min'].map(day => <span key={day}>{day}</span>)}
        {Array.from({ length: offset }, (_, i) => <span key={'blank-' + i}/>)}
        {Array.from({ length: days }, (_, i) => {
          const value = new Date(year, index, i + 1).toISOString();
          const key = dayKey(value);
          return <button type="button" key={key} aria-pressed={selected === key} data-meeting={marked.has(key)}
            aria-label={new Date(value).toLocaleDateString('id-ID', { dateStyle: 'long' }) + (marked.has(key) ? ', ada usulan' : '')}
            onClick={() => onSelect(selected === key ? '' : key)}>{i + 1}</button>;
        })}
      </div>
      {selected && <button className="button ghost" type="button" onClick={() => onSelect('')}>Tampilkan semua tanggal</button>}
    </div>
  </Panel>;
}

function dayKey(value: string) { return new Date(value).toLocaleDateString('en-CA'); }

export function InvestorDashboard({ accountID, token, email, name, room }: {
  accountID: string; token: string; email: string; name?: string; room?: ReactNode;
}) {
  const { section = '' } = useParams();
  const { hash } = useLocation();
  const sectionName = room ? 'diskusi' : section;
  const active = navigation.find(([path]) => path === (sectionName ? '/' + sectionName : '')) ?? navigation[0];
  const [query, setQuery] = useState('');
  const [meetingDay, setMeetingDay] = useState('');
  const [watched, setWatched] = useState(() => readWatchlist(accountID));
  const [error, setError] = useState('');
  const [leaving, setLeaving] = useState(false);
  const watchAnchor = useRef<HTMLDivElement>(null);
  const result = usePrivate<Summary[]>('/expansion/discussions', token, accountID, !room && sectionName !== 'pengaturan');
  useEffect(() => { setQuery(''); }, [sectionName]);
  useEffect(() => {
    const sync = (event: StorageEvent) => { if (event.key === watchKey(accountID) || event.key === null) setWatched(readWatchlist(accountID)); };
    window.addEventListener('storage', sync);
    return () => window.removeEventListener('storage', sync);
  }, [accountID]);
  useEffect(() => {
    if (hash === '#pantauan' && !sectionName) watchAnchor.current?.scrollIntoView({ block: 'start' });
  }, [hash, sectionName]);

  const all = result.data ?? [];
  const matches = (...values: (string | undefined)[]) => values.join(' ').toLocaleLowerCase('id-ID').includes(query.trim().toLocaleLowerCase('id-ID'));
  const discussions = all.filter(item => matches(item.title, item.business_name, item.last_message?.body, labels[item.status]));
  const meetings = discussions.flatMap(item => (item.meetings ?? []).map(meeting => ({ ...meeting, item })));
  const upcoming = meetings.filter(meeting => Date.parse(meeting.meeting_at) >= Date.now()).sort((a, b) => Date.parse(a.meeting_at) - Date.parse(b.meeting_at));
  const accesses = discussions.flatMap(item => (item.access ?? []).map(access => ({
    ...access, item, status: access.status === 'approved' && access.expires_at && Date.parse(access.expires_at) <= Date.now() ? 'expired' : access.status,
  })));
  const visibleWatchlist = watched.filter(item => matches(item.title, item.business_name, item.city));
  const history = discussions.filter(item => item.outcome || item.status === 'closed');
  const messages = discussions.filter(item => item.last_message).sort((a, b) => Date.parse(b.last_message!.created_at) - Date.parse(a.last_message!.created_at));
  const displayName = name?.trim() || email || 'Investor';
  function remove(id: string) {
    const next = watched.filter(item => item.id !== id);
    if (saveWatchlist(accountID, next)) { setWatched(next); setError(''); }
    else setError('Daftar pantauan tidak dapat diperbarui.');
  }
  async function signOut() {
    setLeaving(true);
    try { if ((await supabase?.auth.signOut())?.error) setError('Belum bisa keluar. Coba lagi.'); }
    catch { setError('Belum bisa keluar. Coba lagi.'); }
    finally { setLeaving(false); }
  }
  const link = (item: Summary, label = 'Buka diskusi') => <Link className="investor-link" to={discussionPath(item.id)}>{label}<ArrowRight size={14} aria-hidden="true"/></Link>;
  const see = (section: string) => <Link className="investor-link" to={base + section}>Lihat semua <ArrowRight size={14} aria-hidden="true"/></Link>;
  const list = (items: ReactNode[], empty: string) => items.length ? <ul className="investor-list">{items}</ul> : <Empty>{query.trim() ? 'Tidak ada hasil untuk pencarian ini.' : empty}</Empty>;
  const discussionRows = (items: Summary[]) => items.map(item => <Row key={item.id} title={item.business_name} subtitle={item.title}
    caption={<Status status={item.status}/>} action={link(item)}/>);
  const meetingRows = (items: typeof meetings) => items.map(meeting => <Row key={meeting.id} title={meeting.item.business_name} subtitle={meeting.body}
    caption={<time dateTime={meeting.meeting_at}>{shortDate(meeting.meeting_at)}</time>} action={link(meeting.item)}/>);

  return <div className="investor-shell">
    <header className="investor-header">
      <Link to={base} className="brand" aria-label="Lokama, Ringkasan investor"><BrandIcon/>Lokama</Link>
      {!room && sectionName !== 'pengaturan' && <form className="investor-search" role="search" onSubmit={(event: FormEvent) => event.preventDefault()}>
        <Search size={17} aria-hidden="true"/><input aria-label="Cari di ruang investor" type="search" placeholder="Cari UMKM, rencana, atau diskusi…" value={query} onChange={event => setQuery(event.target.value)}/>
      </form>}
      <Link className="investor-account" to={base + '/pengaturan'}><UserRound size={20} aria-hidden="true"/><span><strong>{displayName}</strong><small>Investor</small></span></Link>
    </header>
    <aside className="investor-sidebar"><nav aria-label="Menu investor">
      <span className="investor-nav-label">Ruang investor</span>
      <NavLink end to={base}><LayoutDashboard size={17}/>Ringkasan</NavLink>
      <Link to={base + '#pantauan'} aria-current={!sectionName && hash === '#pantauan' ? 'location' : undefined}><Bookmark size={17}/>Daftar Pantauan</Link>
      <span className="investor-nav-label">Penjajakan</span>
      {navigation.slice(1,-1).map(([path,label,Icon]) => <NavLink key={path} to={base + path}><Icon size={17}/>{label}</NavLink>)}
      <span className="investor-nav-label">Akun</span>
      <NavLink to={base + '/pengaturan'}><Settings size={17}/>Pengaturan</NavLink>
    </nav></aside>
    <div className="investor-content" id="investor-content" tabIndex={-1}>
      {error && <Notice error>{error}</Notice>}
      {room ?? <>
        <div className="investor-intro"><div><h1>{active[1]}</h1><p>{!sectionName ? 'Pantau rencana tersimpan dan proses penjajakan UMKM.' : 'Ruang penjajakan kemitraan Lokama.'}</p></div>
          {!sectionName && <span className="investor-mode"><CircleHelp size={16}/> Mode simulasi penjajakan</span>}</div>
        {sectionName === 'pengaturan' ? <Panel title="Profil investor">
          <dl className="investor-profile"><div><dt>Nama akun</dt><dd>{displayName}</dd></div><div><dt>Email</dt><dd>{email}</dd></div><div><dt>Peran</dt><dd>Calon mitra modal</dd></div></dl>
          <div className="investor-settings-actions"><Link className="button outline" to="/lupa-kata-sandi">Atur ulang kata sandi</Link><button type="button" className="button ghost" disabled={leaving} onClick={() => void signOut()}><LogOut size={16}/> Keluar</button></div>
        </Panel> : <>
          {!sectionName && <>
            <dl className="investor-metrics">
              {([
                ['Minat diajukan', all.length, '/minat', ClipboardList], ['Dalam pantauan', watched.length, '#pantauan', Bookmark],
                ['Akses laporan aktif', accesses.filter(item => item.status === 'approved').length, '/laporan', FileText],
                ['Diskusi aktif', all.filter(item => item.status === 'open').length, '/diskusi', MessageSquare],
              ] as const).map(([label,value,path,Icon]) => <div key={label}><dt><Link to={base + path}><Icon size={17}/>{label}</Link></dt><dd>{result.isPending || result.isError ? (path === '#pantauan' ? value : '—') : value}</dd></div>)}
            </dl>
            <div ref={watchAnchor} className="investor-watch-anchor"><Panel title="Daftar Pantauan" anchor="pantauan">
              {list(visibleWatchlist.map(plan => <Row key={plan.id} title={plan.business_name} subtitle={plan.title + ' · ' + plan.city}
                caption={<span className="investor-amount">{money.format(plan.funding_need)}</span>}
                action={<><Link className="investor-link" to={'/ekspansi/' + plan.id}>Lihat rencana <ArrowRight size={14}/></Link><button className="investor-icon" type="button" aria-label={'Hapus ' + plan.title + ' dari pantauan'} onClick={() => remove(plan.id)}><Trash2 size={16}/></button></>}/>),
              'Belum ada rencana tersimpan. Pilih Simpan ke pantauan saat membaca detail rencana UMKM.')}</Panel></div>
          </>}
          <BrowseStatus error={result.error} loading={result.isPending} empty={false} retry={() => void result.refetch()}>
            {!sectionName && <div className="investor-overview">
              <Panel title="Aktivitas terbaru" action={see('/minat')}>{list(discussionRows(discussions.slice(0,3)), 'Belum ada aktivitas penjajakan.')}</Panel>
              <Panel title="Pesan terbaru" action={see('/diskusi')}>{list(messages.slice(0,3).map(item => <Row key={item.id} title={item.business_name} subtitle={item.last_message?.body} action={link(item, 'Buka')}/>), 'Pesan baru muncul setelah diskusi dimulai.')}</Panel>
              <Panel title="Pertemuan berikutnya" action={see('/pertemuan')}>{list(meetingRows(upcoming.slice(0,3)), 'Belum ada usulan pertemuan mendatang.')}</Panel>
            </div>}
            {sectionName === 'minat' && <Panel title="Minat berdiskusi">{list(discussions.map(item => <Row key={item.id} title={item.business_name}
              subtitle={item.title + ' · ' + shortDate(item.created_at)} caption={<Status status={item.status}/>} action={link(item, 'Lihat minat')}/>), 'Belum ada minat berdiskusi yang diajukan.')}</Panel>}
            {sectionName === 'diskusi' && <Panel title="Daftar diskusi">{list(discussionRows(discussions), 'Belum ada ruang diskusi.')}</Panel>}
            {sectionName === 'laporan' && <Panel title="Permintaan dan izin laporan">{list(accesses.map(access => <Row key={access.id} title={access.item.business_name}
              subtitle={access.purpose + (access.expires_at ? ' · Hingga ' + shortDate(access.expires_at) : '')} caption={<Status status={access.status}/>}
              action={link(access.item, 'Buka di diskusi')}/>), 'Ajukan akses laporan dari ruang diskusi. Status izin akan muncul di sini.')}</Panel>}
            {sectionName === 'pertemuan' && <div className="investor-meetings">
              <MeetingCalendar dates={meetings.map(meeting => meeting.meeting_at)} selected={meetingDay} onSelect={setMeetingDay}/>
              <div className="investor-meeting-lists">
                {meetingDay ? <Panel title="Usulan pada tanggal terpilih">{list(meetingRows(meetings.filter(meeting => dayKey(meeting.meeting_at) === meetingDay)), 'Tidak ada usulan pada tanggal ini.')}</Panel> : <>
                  <Panel title="Usulan mendatang">{list(meetingRows(upcoming), 'Belum ada usulan pertemuan mendatang.')}</Panel>
                  <Panel title="Usulan terdahulu">{list(meetingRows(meetings.filter(meeting => Date.parse(meeting.meeting_at) < Date.now()).sort((a,b) => Date.parse(b.meeting_at) - Date.parse(a.meeting_at))), 'Belum ada usulan pertemuan terdahulu.')}</Panel>
                </>}
              </div>
            </div>}
            {sectionName === 'riwayat' && <Panel title="Hasil penjajakan">{list(history.map(item => <Row key={item.id} title={item.business_name}
              subtitle={item.outcome?.note ?? item.title} caption={<Status status={item.outcome?.outcome ?? item.status}/>} action={link(item, 'Lihat riwayat')}/>), 'Catatan hasil diskusi akan muncul di sini.')}</Panel>}
          </BrowseStatus>
        </>}
      </>}
    </div>
  </div>;
}
