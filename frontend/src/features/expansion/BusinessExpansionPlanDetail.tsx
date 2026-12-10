import { useId, useRef, useState, type FormEvent } from 'react';
import { ArrowLeft, ArrowRight, FileText, Globe, Info, Rocket, X } from 'lucide-react';
import { Link } from 'react-router-dom';
import { money } from '../../shared/lib/api';
import { useTradeAction } from '../../shared/hooks/useTradeAction';
import { useAccount } from '../auth/session';
import { ExpansionBadge, ExpansionPlanImage } from './BusinessExpansionUI';
import {
  expansionDate,
  expansionNumber as n,
  planStatus,
  reviewStatus,
  type ExpansionPlan,
  type ExpansionSession,
} from './business-expansion-data';

export function BusinessExpansionPlanDetail({
  plan,
  token,
}: ExpansionSession & { plan: ExpansionPlan }) {
  const business = useAccount().data?.business;
  const action = useTradeAction(token);
  const modal = useRef<HTMLDialogElement>(null);
  const modalTitle = useId();
  const [open, setOpen] = useState(false);
  const busy = Boolean(action.pending);
  const publicVisible =
    plan.status === 'published' && (!plan.review_status || plan.review_status === 'approved');
  async function publish(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    if (
      await action.send(
        `/expansion/plans/${plan.id}/publish`,
        { expected_version: plan.revision, include_report: form.has('include_report') },
        'Ringkasan rencana simulasi berhasil diterbitkan.',
      )
    )
      modal.current?.close();
  }
  return (
    <>
      <Link
        className="business-expansion-back"
        to="/app/ekspansi"
      >
        <ArrowLeft size={18} />
        Kembali ke rencana
      </Link>
      {!open && action.feedback}
      <article className="business-expansion-panel business-expansion-plan-detail">
        <header>
          <ExpansionPlanImage
            imageID={business?.image_id}
            token={token}
          />
          <div>
            <h2>{plan.title}</h2>
            <p>Dibuat {expansionDate(plan.created_at)}</p>
          </div>
          <ExpansionBadge tone={plan.status === 'published' ? 'green' : 'neutral'}>
            {planStatus[plan.status]}
          </ExpansionBadge>
        </header>
        <dl className="business-expansion-plan-facts">
          <div>
            <dt>Kapasitas saat ini</dt>
            <dd>
              {n.format(plan.current_capacity)}
              <small>{plan.capacity_unit}</small>
            </dd>
          </div>
          <div>
            <dt>Target kapasitas</dt>
            <dd>
              {n.format(plan.target_capacity)}
              <small>{plan.capacity_unit}</small>
            </dd>
          </div>
          <div>
            <dt>Kebutuhan modal</dt>
            <dd>
              {money.format(plan.funding_need)}
              <small>Simulasi</small>
            </dd>
          </div>
        </dl>
        <section>
          <h3>Deskripsi rencana</h3>
          <p>{plan.objective}</p>
        </section>
        <section>
          <h3>Ringkasan publik</h3>
          <p>{plan.public_summary}</p>
        </section>
        <section>
          <h3>Rincian anggaran</h3>
          <div className="business-expansion-table-scroll">
            <table className="workspace-table">
              <caption className="sr-only">Rincian anggaran simulasi</caption>
              <thead>
                <tr>
                  <th>Penggunaan dana</th>
                  <th className="numeric">Biaya</th>
                </tr>
              </thead>
              <tbody>
                {plan.budget.map((line, index) => (
                  <tr key={index}>
                    <td>{line.label}</td>
                    <td className="numeric">{money.format(line.amount)}</td>
                  </tr>
                ))}
              </tbody>
              <tfoot>
                <tr>
                  <th scope="row">Total kebutuhan modal</th>
                  <td className="numeric">{money.format(plan.funding_need)}</td>
                </tr>
              </tfoot>
            </table>
          </div>
        </section>
        <section>
          <h3>Asumsi proyeksi</h3>
          <p>{plan.assumptions}</p>
        </section>
        <section>
          <h3>Risiko dan mitigasi</h3>
          <p>{plan.risks}</p>
        </section>
        <section>
          <h3>Laporan simulasi</h3>
          <div className="business-expansion-report-row">
            <FileText
              size={22}
              aria-hidden="true"
            />
            <div>
              <strong>Ringkasan penjualan simulasi</strong>
              <p>
                {plan.has_report
                  ? 'Laporan sudah disiapkan. Akses diberikan per investor melalui permintaan laporan.'
                  : plan.status === 'draft'
                    ? 'Pilih untuk menyiapkan laporan saat menerbitkan ringkasan rencana.'
                    : 'Rencana ini diterbitkan tanpa ringkasan laporan.'}
              </p>
            </div>
            <ExpansionBadge tone={plan.has_report ? 'green' : 'neutral'}>
              {plan.has_report ? 'Disiapkan' : 'Belum disiapkan'}
            </ExpansionBadge>
          </div>
        </section>
        {plan.status === 'published' && plan.review_status && plan.review_status !== 'approved' && (
          <div className="business-expansion-notice">
            <Info
              size={18}
              aria-hidden="true"
            />
            <p>
              <strong>{reviewStatus[plan.review_status]}.</strong>{' '}
              {plan.review_note || 'Ringkasan belum ditampilkan kepada publik.'}
            </p>
          </div>
        )}
        <footer>
          {plan.status === 'draft' && (
            <button
              className="button primary"
              type="button"
              onClick={() => {
                modal.current?.showModal();
                setOpen(true);
              }}
            >
              <Globe size={17} />
              Terbitkan Ringkasan
            </button>
          )}
          {publicVisible && (
            <Link
              className="button outline"
              to={'/ekspansi/' + plan.id}
            >
              <Globe size={17} />
              Lihat Ringkasan Publik
            </Link>
          )}
          <Link
            className="button outline"
            to="/app/ekspansi#diskusi-ekspansi"
          >
            Penjajakan Investor
            <ArrowRight size={16} />
          </Link>
        </footer>
      </article>
      <dialog
        className="business-expansion-modal"
        ref={modal}
        aria-labelledby={modalTitle}
        onClose={() => setOpen(false)}
        onCancel={(event) => {
          if (busy) event.preventDefault();
        }}
      >
        <header>
          <Rocket
            size={26}
            aria-hidden="true"
          />
          <div>
            <h2 id={modalTitle}>Terbitkan Ringkasan</h2>
            <p>
              Ringkasan rencana akan tersedia untuk penjajakan simulasi sesuai status peninjauannya.
            </p>
          </div>
          <button
            className="business-expansion-icon-button"
            type="button"
            disabled={busy}
            aria-label="Tutup publikasi rencana"
            onClick={() => modal.current?.close()}
          >
            <X size={20} />
          </button>
        </header>
        <form onSubmit={publish}>
          {open && action.feedback}
          <label className="business-expansion-checkbox">
            <input
              type="checkbox"
              name="include_report"
              disabled={busy}
            />
            <span>
              <strong>Siapkan ringkasan laporan simulasi</strong>
              <small>
                Ringkasan penjualan usaha disimpan saat publikasi. Investor tetap perlu meminta izin
                untuk membacanya.
              </small>
            </span>
          </label>
          <footer>
            <button
              type="button"
              className="button outline"
              disabled={busy}
              onClick={() => modal.current?.close()}
            >
              Batal
            </button>
            <button
              type="submit"
              className="button primary"
              disabled={busy}
            >
              {busy ? 'Menerbitkan…' : 'Terbitkan'}
            </button>
          </footer>
        </form>
      </dialog>
    </>
  );
}
