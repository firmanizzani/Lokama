import { useId, useRef, useState, type FormEvent } from 'react';
import {
  ArrowLeft,
  ArrowRight,
  CalendarDays,
  Check,
  FileText,
  Handshake,
  LockKeyhole,
  MessageCircle,
  UserRound,
  X,
} from 'lucide-react';
import { useQuery } from '@tanstack/react-query';
import { Link } from 'react-router-dom';
import { BrowseStatus } from '../../shared/components/BrowseStatus';
import { money } from '../../shared/lib/api';
import { privateQueryOptions, usePrivate } from '../../shared/hooks/usePrivate';
import { useTradeAction } from '../../shared/hooks/useTradeAction';
import { ExpansionBadge } from './BusinessExpansionUI';
import {
  canReadExpansionReport,
  currentAccess,
  expansionDate,
  expansionNumber as n,
  outcomeLabels,
  threadState,
  threadStateLabels,
  type ExpansionReport,
  type ExpansionSession,
  type ExpansionThreadDetail,
} from './business-expansion-data';

const accessLabels: Record<string, string> = {
  requested: 'Menunggu persetujuan',
  approved: 'Diizinkan',
  rejected: 'Ditolak',
  revoked: 'Dicabut',
};
export function BusinessExpansionDiscussion({
  id,
  token,
  accountID,
}: ExpansionSession & { id: string }) {
  const path = '/expansion/discussions/' + encodeURIComponent(id);
  const room = useQuery({
    ...privateQueryOptions<ExpansionThreadDetail>(path, token, accountID),
    refetchInterval: 5_000,
    refetchIntervalInBackground: false,
  });
  const action = useTradeAction(token);
  const [accessOpen, setAccessOpen] = useState(false);
  const [outcomeOpen, setOutcomeOpen] = useState(false);
  const [showReport, setShowReport] = useState(false);
  const [allowReport, setAllowReport] = useState(false);
  const accessModal = useRef<HTMLDialogElement>(null);
  const outcomeModal = useRef<HTMLDialogElement>(null);
  const title = useId();
  const data = room.data;
  const grant = currentAccess(data?.access ?? []);
  const busy = Boolean(action.pending);
  const canManage = Boolean(
    data?.is_owner &&
    data.status === 'open' &&
    data.has_report &&
    grant &&
    ['requested', 'approved'].includes(grant.status),
  );
  const report = usePrivate<ExpansionReport>(
    path + '/report',
    token,
    accountID,
    Boolean(showReport && data?.is_owner && data.has_report),
  );
  const expired =
    grant?.status === 'approved' &&
    (!grant.expires_at || Date.parse(grant.expires_at) <= Date.now());
  function openAccess() {
    setAllowReport(grant?.status === 'requested' || Boolean(data && canReadExpansionReport(data)));
    accessModal.current?.showModal();
    setAccessOpen(true);
  }
  async function saveAccess(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!grant || !canManage) return;
    const command = grant.status === 'requested' ? (allowReport ? 'approve' : 'reject') : 'revoke';
    if (grant.status === 'approved' && allowReport) {
      accessModal.current?.close();
      return;
    }
    const days = command === 'approve' ? Number(new FormData(event.currentTarget).get('days')) : 0;
    if (
      await action.send(
        `/expansion/access/${grant.id}/${command}`,
        { days },
        command === 'approve'
          ? 'Akses laporan diberikan.'
          : command === 'reject'
            ? 'Permintaan laporan ditolak.'
            : 'Akses laporan dicabut.',
      )
    )
      accessModal.current?.close();
  }
  async function saveOutcome(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    const outcome = String(form.get('outcome') || 'closed').trim();
    const note = String(form.get('note') || '').trim();
    if (
      await action.send(
        path + '/outcomes',
        { outcome, note },
        outcome === 'closed'
          ? 'Penjajakan selesai. Riwayat percakapan tetap tersedia.'
          : 'Catatan hasil penjajakan tersimpan.',
      )
    )
      outcomeModal.current?.close();
  }
  const meetings = (data?.messages ?? [])
    .filter((message) => Boolean(message.meeting_at))
    .sort((a, b) => Date.parse(b.meeting_at!) - Date.parse(a.meeting_at!));
  return (
    <>
      <Link
        to="/app/ekspansi#diskusi-ekspansi"
        className="business-expansion-back"
      >
        <ArrowLeft size={18} />
        Kembali ke penjajakan
      </Link>
      {!accessOpen && !outcomeOpen && action.feedback}
      <BrowseStatus
        loading={room.isPending}
        error={room.error}
        empty={false}
        retry={() => void room.refetch()}
      >
        {data && data.is_owner ? (
          <>
            <article className="business-expansion-panel business-expansion-discussion-detail">
              <header>
                <span className="business-expansion-avatar">
                  <UserRound
                    size={27}
                    aria-hidden="true"
                  />
                </span>
                <div>
                  <h2>{data.investor_name || 'Calon investor'}</h2>
                  <p>Calon investor · Simulasi</p>
                </div>
                <ExpansionBadge
                  tone={
                    data.status === 'closed'
                      ? 'neutral'
                      : threadState(data) === 'waiting'
                        ? 'amber'
                        : 'green'
                  }
                >
                  {threadStateLabels[threadState(data)]}
                </ExpansionBadge>
              </header>
              <section>
                <h3>Rencana yang diminati</h3>
                <Link
                  className="business-expansion-related-plan"
                  to={'/app/ekspansi?plan=' + data.plan_id}
                >
                  <Handshake
                    size={23}
                    aria-hidden="true"
                  />
                  <strong>{data.title}</strong>
                  <ArrowRight
                    size={18}
                    aria-hidden="true"
                  />
                </Link>
              </section>
              <dl className="business-expansion-info">
                <div>
                  <dt>
                    Kebutuhan modal <small>(simulasi)</small>
                  </dt>
                  <dd>{money.format(data.funding_need)}</dd>
                </div>
                <div>
                  <dt>Sumber penjajakan</dt>
                  <dd>Ringkasan rencana publik</dd>
                </div>
                <div>
                  <dt>Tanggal masuk</dt>
                  <dd>{expansionDate(data.created_at)}</dd>
                </div>
              </dl>
              <section>
                <h3>Akses laporan</h3>
                <div className="business-expansion-report-row">
                  <FileText
                    size={23}
                    aria-hidden="true"
                  />
                  <div>
                    <strong>
                      {data.has_report
                        ? 'Ringkasan laporan simulasi disiapkan'
                        : 'Belum ada laporan yang disiapkan'}
                    </strong>
                    <p>
                      {grant
                        ? expired
                          ? 'Izin sebelumnya sudah kedaluwarsa.'
                          : `Akses investor: ${accessLabels[grant.status] || grant.status}.`
                        : 'Belum ada permintaan akses laporan dari investor.'}
                    </p>
                  </div>
                  <button
                    className="button outline"
                    type="button"
                    disabled={!data.has_report || data.status !== 'open'}
                    onClick={openAccess}
                  >
                    <LockKeyhole size={16} />
                    Kelola Akses
                  </button>
                </div>
                {data.has_report && (
                  <button
                    className="business-expansion-text-button"
                    type="button"
                    onClick={() => setShowReport(!showReport)}
                  >
                    {showReport ? 'Tutup ringkasan laporan' : 'Lihat ringkasan laporan usaha'}
                  </button>
                )}
                {showReport && (
                  <BrowseStatus
                    loading={report.isPending}
                    error={report.error}
                    empty={!report.data}
                    retry={() => void report.refetch()}
                  >
                    {report.data && (
                      <dl className="business-expansion-info business-expansion-report-facts">
                        <div>
                          <dt>Periode</dt>
                          <dd>
                            {report.data.facts.period_start} – {report.data.facts.period_end}
                          </dd>
                        </div>
                        <div>
                          <dt>Penjualan sendiri</dt>
                          <dd>{money.format(report.data.facts.own_sales)}</dd>
                        </div>
                        <div>
                          <dt>Penjualan titipan</dt>
                          <dd>{money.format(report.data.facts.consignment_gross)}</dd>
                        </div>
                        <div>
                          <dt>Hak produsen</dt>
                          <dd>{money.format(report.data.facts.producer_rights)}</dd>
                        </div>
                        <div>
                          <dt>Jumlah transaksi</dt>
                          <dd>{n.format(report.data.facts.sales_count)} transaksi</dd>
                        </div>
                      </dl>
                    )}
                  </BrowseStatus>
                )}
              </section>
              {meetings.length > 0 && (
                <section>
                  <h3>Usulan jadwal pertemuan</h3>
                  <div className="business-expansion-meetings">
                    {meetings.map((meeting) => (
                      <div
                        className="business-expansion-meeting-item"
                        key={meeting.id}
                      >
                        <CalendarDays
                          size={18}
                          aria-hidden="true"
                        />
                        <div>
                          <strong>{expansionDate(meeting.meeting_at)}</strong>
                          <p>{meeting.body}</p>
                          <small>
                            Diusulkan oleh {meeting.is_mine ? 'Anda' : meeting.author_name || 'Calon investor'}
                          </small>
                        </div>
                      </div>
                    ))}
                  </div>
                </section>
              )}
              {data.outcomes.length > 0 && (
                <section>
                  <h3>Catatan hasil penjajakan</h3>
                  <div className="business-expansion-outcomes">
                    {data.outcomes.map((outcome) => (
                      <div key={outcome.id}>
                        <strong>{outcomeLabels[outcome.outcome] || outcome.outcome}</strong>
                        <p>{outcome.note}</p>
                        <small>{expansionDate(outcome.created_at)}</small>
                      </div>
                    ))}
                  </div>
                </section>
              )}
              <footer>
                <Link
                  className="button primary"
                  to={'/app/chat?jenis=investor&diskusi=' + data.id}
                >
                  <MessageCircle size={17} />
                  Buka Chat
                </Link>
                {data.status === 'open' && (
                  <button
                    type="button"
                    className="button outline"
                    onClick={() => {
                      outcomeModal.current?.showModal();
                      setOutcomeOpen(true);
                    }}
                  >
                    <Check size={17} />
                    Catat Hasil Penjajakan
                  </button>
                )}
              </footer>
            </article>
          </>
        ) : data ? (
          <div className="business-expansion-empty">
            Penjajakan ini tidak tersedia untuk akun usaha Anda.
          </div>
        ) : null}
      </BrowseStatus>
      <dialog
        className="business-expansion-modal"
        ref={accessModal}
        aria-labelledby={`${title}-access`}
        onClose={() => setAccessOpen(false)}
        onCancel={(event) => {
          if (busy) event.preventDefault();
        }}
      >
        <header>
          <LockKeyhole
            size={26}
            aria-hidden="true"
          />
          <div>
            <h2 id={`${title}-access`}>Kelola Akses Laporan</h2>
            <p>Atur izin ringkasan laporan simulasi untuk investor ini.</p>
          </div>
          <button
            className="business-expansion-icon-button"
            type="button"
            disabled={busy}
            aria-label="Tutup akses laporan"
            onClick={() => accessModal.current?.close()}
          >
            <X size={20} />
          </button>
        </header>
        <form onSubmit={saveAccess}>
          {accessOpen && action.feedback}
          {canManage ? (
            <>
              <label className="business-expansion-checkbox">
                <input
                  type="checkbox"
                  checked={allowReport}
                  disabled={busy}
                  onChange={(event) => setAllowReport(event.target.checked)}
                />
                <span>
                  <strong>Ringkasan penjualan simulasi</strong>
                  <small>
                    Periode penjualan, omzet produk sendiri dan titipan, serta hak produsen.
                  </small>
                </span>
              </label>
              {grant?.purpose && (
                <p className="business-expansion-access-purpose">
                  <strong>Tujuan permintaan</strong>
                  {grant.purpose}
                </p>
              )}
              {grant?.status === 'requested' && allowReport && (
                <label>
                  Durasi akses (hari)
                  <input
                    name="days"
                    type="number"
                    min={1}
                    max={14}
                    defaultValue={3}
                    required
                    disabled={busy}
                  />
                  <small>Akses berlaku selama 1–14 hari.</small>
                </label>
              )}
              {grant?.status === 'approved' && (
                <p className="business-expansion-access-purpose">
                  {expired
                    ? 'Akses sebelumnya telah berakhir.'
                    : `Berlaku sampai ${expansionDate(grant.expires_at)}.`}{' '}
                  {allowReport
                    ? 'Izin saat ini tetap dipertahankan.'
                    : 'Izin membaca laporan akan dicabut.'}
                </p>
              )}
              {grant?.status === 'requested' && !allowReport && (
                <p className="business-expansion-access-purpose">
                  Permintaan akses akan ditolak saat Anda menyimpan.
                </p>
              )}
            </>
          ) : (
            <div className="business-expansion-empty">
              Belum ada permintaan akses yang dapat diproses. Investor dapat meminta laporan melalui
              Chat setelah laporan disiapkan.
            </div>
          )}
          <footer>
            <button
              className="button outline"
              type="button"
              disabled={busy}
              onClick={() => accessModal.current?.close()}
            >
              Batal
            </button>
            <button
              className="button primary"
              type="submit"
              disabled={busy || !canManage}
            >
              {busy ? 'Menyimpan…' : 'Simpan Akses'}
            </button>
          </footer>
        </form>
      </dialog>
      <dialog
        className="business-expansion-modal"
        ref={outcomeModal}
        aria-labelledby={`${title}-outcome`}
        onClose={() => setOutcomeOpen(false)}
        onCancel={(event) => {
          if (busy) event.preventDefault();
        }}
      >
        <header>
          <Check
            size={26}
            aria-hidden="true"
          />
          <div>
            <h2 id={`${title}-outcome`}>Catat Hasil Penjajakan</h2>
            <p>
              Pilih tindak lanjut diskusi. Memilih Penjajakan selesai akan mengubah percakapan
              menjadi hanya-baca.
            </p>
          </div>
          <button
            className="business-expansion-icon-button"
            type="button"
            disabled={busy}
            aria-label="Tutup hasil penjajakan"
            onClick={() => outcomeModal.current?.close()}
          >
            <X size={20} />
          </button>
        </header>
        <form onSubmit={saveOutcome}>
          {outcomeOpen && action.feedback}
          <label>
            Status hasil diskusi
            <select
              name="outcome"
              defaultValue="further_review"
              disabled={busy}
            >
              <option value="further_review">Lanjut kajian</option>
              <option value="closed">Selesai (tutup diskusi)</option>
            </select>
          </label>
          <label>
            Catatan hasil dan langkah berikutnya
            <textarea
              name="note"
              required
              minLength={3}
              maxLength={1000}
              rows={3}
              disabled={busy}
            />
          </label>
          <footer>
            <button
              className="button outline"
              type="button"
              disabled={busy}
              onClick={() => outcomeModal.current?.close()}
            >
              Batal
            </button>
            <button
              className="button primary"
              type="submit"
              disabled={busy}
            >
              {busy ? 'Menyimpan…' : 'Simpan Hasil'}
            </button>
          </footer>
        </form>
      </dialog>
    </>
  );
}
