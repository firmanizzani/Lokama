import { useState, type FormEvent } from 'react';
import { useSearchParams, useLocation } from 'react-router-dom';
import {
  Banknote,
  CircleCheck,
  Clock3,
  FileText,
  HandCoins,
  Plus,
  Search,
  Wallet,
} from 'lucide-react';
import { WorkspacePageHeading } from '../workspace/WorkspacePageHeading';
import { OperationsStatus, OperationsSummary } from '../workspace/OperationsSummary';
import { ConsignmentDialog as SettlementDialog } from '../partnerships/ConsignmentUI';
import { BrowseStatus } from '../../shared/components/BrowseStatus';
import { Notice } from '../../shared/components/Notice';
import { usePrivate } from '../../shared/hooks/usePrivate';
import { useTradeAction } from '../../shared/hooks/useTradeAction';
import { money } from '../../shared/lib/api';
import { PaymentEvidence } from './PaymentEvidence';
import { PaymentChannelPanel, PaymentMethodPills, type PaymentMethodCode } from './PaymentMethodDetails';
import {
  invoiceLabels,
  invoiceRemaining,
  invoiceState,
  paymentLabels,
  paymentMethods,
  reportableAmount,
  settlementDate,
  settlementID,
  settlementMonth,
  type SettlementInvoice,
  type SettlementPartner,
  type SettlementPayment,
} from './settlement-data';
import './settlement.css';

type Props = { token: string; accountID: string };
type Overlay =
  | { kind: 'create' }
  | { kind: 'report'; invoiceID: string }
  | {
      kind: 'confirm' | 'reject';
      invoiceID: string;
      paymentID: string;
    };

function InvoiceStatus({ invoice }: { invoice: SettlementInvoice }) {
  const state = invoiceState(invoice);
  return (
    <OperationsStatus tone={state === 'paid' ? 'green' : 'orange'}>
      {invoiceLabels[state]}
    </OperationsStatus>
  );
}

export function SettlementWorkspace({ token, accountID }: Props) {
  const [params, setParams] = useSearchParams();
  const location = useLocation();
  const requestedTab =
    params.get('tab') || (location.hash === '#riwayat-setoran' ? 'history' : 'incoming');
  const tab = ['incoming', 'outgoing', 'history'].includes(requestedTab)
    ? requestedTab
    : 'incoming';
  const invoices = usePrivate<SettlementInvoice[]>('/invoices', token, accountID);
  const partnerships = usePrivate<SettlementPartner[]>('/partnerships', token, accountID);
  const action = useTradeAction(token);
  const [query, setQuery] = useState('');
  const [filter, setFilter] = useState('all');
  const [month, setMonth] = useState('');
  const [detailID, setDetailID] = useState('');
  const [overlay, setOverlay] = useState<Overlay | null>(null);
  const all = invoices.data ?? [];
  const incoming = all.filter((invoice) => !invoice.is_producer);
  const outgoing = all.filter((invoice) => invoice.is_producer);
  const eligible = (partnerships.data ?? []).filter(
    (partner) => partner.viewer_id === partner.producer_id && partner.status !== 'negotiating',
  );
  const selected = all.find((invoice) => invoice.id === detailID);
  const history = all
    .flatMap((invoice) => invoice.payments.map((payment) => ({ invoice, payment })))
    .sort((first, second) => second.payment.created_at.localeCompare(first.payment.created_at));
  const source = tab === 'outgoing' ? outgoing : incoming;
  const matches = (...values: string[]) =>
    values.join(' ').toLocaleLowerCase('id-ID').includes(query.trim().toLocaleLowerCase('id-ID'));
  const invoiceRows = source.filter(
    (invoice) =>
      matches(invoice.id, invoice.producer_name, invoice.retailer_name) &&
      (filter === 'all' ||
        (filter === 'unpaid'
          ? invoiceState(invoice) !== 'paid'
          : invoiceState(invoice) === filter)),
  );
  const historyRows = history.filter(
    ({ invoice, payment }) =>
      matches(
        payment.id,
        invoice.id,
        invoice.producer_name,
        invoice.retailer_name,
        payment.reference,
      ) &&
      (filter === 'all' || payment.status === filter) &&
      (!month || settlementMonth(payment.created_at) === month),
  );
  const activeInvoice =
    overlay && 'invoiceID' in overlay
      ? all.find((invoice) => invoice.id === overlay.invoiceID)
      : undefined;
  const activePayment =
    overlay && 'paymentID' in overlay
      ? activeInvoice?.payments.find((payment) => payment.id === overlay.paymentID)
      : undefined;
  const pending = Boolean(action.pending);
  function changeTab(value: string) {
    setFilter('all');
    setQuery('');
    setMonth('');
    setDetailID('');
    setParams({ tab: value });
  }
  async function decide(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (
      !overlay ||
      !('paymentID' in overlay) ||
      !activePayment ||
      activePayment.status !== 'reported'
    )
      return;
    const reason = String(new FormData(event.currentTarget).get('reason') || '').trim();
    if (
      await action.send(
        '/payments/' + overlay.paymentID + '/' + overlay.kind,
        { reason },
        overlay.kind === 'confirm'
          ? 'Penerimaan setoran dikonfirmasi.'
          : 'Laporan setoran ditolak.',
      )
    )
      setOverlay(null);
  }
  return (
    <div className="settlement-workspace">
      <WorkspacePageHeading>
        <h1>Setoran</h1>
        <p>Kelola tagihan dan pencatatan setoran hasil penjualan bersama mitra usaha.</p>
      </WorkspacePageHeading>
      <OperationsSummary
        items={[
          {
            label: 'Kewajiban setoran',
            value:
              invoices.data &&
              money.format(
                incoming.reduce((total, invoice) => total + invoiceRemaining(invoice), 0),
              ),
            icon: Wallet,
            tone: 'orange',
          },
          {
            label: 'Hak setoran',
            value:
              invoices.data &&
              money.format(
                outgoing.reduce((total, invoice) => total + invoiceRemaining(invoice), 0),
              ),
            icon: HandCoins,
            tone: 'green',
          },
          {
            label: 'Menunggu konfirmasi',
            value:
              invoices.data &&
              history.filter((entry) => entry.payment.status === 'reported').length,
            icon: Clock3,
          },
          {
            label: 'Setoran terkonfirmasi',
            value:
              invoices.data &&
              money.format(all.reduce((total, invoice) => total + invoice.confirmed_amount, 0)),
            icon: CircleCheck,
            tone: 'green',
          },
        ]}
      />
      <nav
        className="workspace-section-nav settlement-tabs"
        aria-label="Bagian Setoran"
      >
        {[
          ['incoming', 'Tagihan Masuk'],
          ['outgoing', 'Tagihan Keluar'],
          ['history', 'Riwayat Setoran'],
        ].map(([value, caption]) => (
          <button
            key={value}
            type="button"
            aria-current={tab === value ? 'page' : undefined}
            onClick={() => changeTab(value)}
          >
            {caption}
          </button>
        ))}
      </nav>
      {action.feedback}
      {invoices.isRefetchError && invoices.data && (
        <Notice error>
          Pembaruan gagal. Data terakhir masih ditampilkan.{' '}
          <button
            type="button"
            className="text-link"
            onClick={() => void invoices.refetch()}
          >
            Muat ulang
          </button>
        </Notice>
      )}
      <section className="operations-panel settlement-panel">
        <header className="settlement-heading">
          <div>
            <h2>
              {tab === 'history'
                ? 'Riwayat Setoran'
                : tab === 'outgoing'
                  ? 'Tagihan Keluar'
                  : 'Tagihan Masuk'}
            </h2>
            <p>
              {tab === 'history'
                ? 'Riwayat pembayaran yang dicatat dan keputusan konfirmasi dari produsen.'
                : tab === 'outgoing'
                  ? 'Tagihan yang Anda terbitkan kepada toko mitra atas penjualan produk titipan.'
                  : 'Kelola kewajiban setoran kepada produsen atas penjualan produk titipan.'}
            </p>
          </div>
          {tab === 'outgoing' && (
            <button
              type="button"
              className="button primary"
              disabled={partnerships.isPending || partnerships.isError || eligible.length === 0}
              onClick={() => setOverlay({ kind: 'create' })}
            >
              <Plus
                size={17}
                aria-hidden="true"
              />
              Terbitkan Tagihan
            </button>
          )}
          {tab === 'incoming' && incoming.some((invoice) => reportableAmount(invoice) > 0) && (
            <button
              type="button"
              className="button primary"
              onClick={() => setOverlay({ kind: 'report', invoiceID: '' })}
            >
              <Plus
                size={17}
                aria-hidden="true"
              />
              Catat Setoran
            </button>
          )}
        </header>
        {tab === 'outgoing' && partnerships.error && (
          <Notice error>
            {partnerships.error.message}{' '}
            <button
              className="text-link"
              type="button"
              onClick={() => void partnerships.refetch()}
            >
              Muat ulang mitra
            </button>
          </Notice>
        )}
        <div
          className="settlement-filters"
          role="group"
          aria-label="Status catatan"
        >
          {(tab === 'history'
            ? [
                ['all', 'Semua'],
                ['confirmed', 'Diterima'],
                ['reported', 'Menunggu Konfirmasi'],
                ['rejected', 'Ditolak'],
              ]
            : [
                ['all', 'Semua'],
                ['unpaid', 'Belum Lunas'],
                ['pending', 'Menunggu Konfirmasi'],
                ['paid', 'Lunas'],
              ]
          ).map(([value, caption]) => (
            <button
              type="button"
              key={value}
              aria-pressed={filter === value}
              onClick={() => setFilter(value)}
            >
              {caption} (
              {tab === 'history'
                ? history.filter((entry) => value === 'all' || entry.payment.status === value)
                    .length
                : source.filter(
                    (invoice) =>
                      value === 'all' ||
                      (value === 'unpaid'
                        ? invoiceState(invoice) !== 'paid'
                        : invoiceState(invoice) === value),
                  ).length}
              )
            </button>
          ))}
        </div>
        <div className="settlement-toolbar">
          <label className="settlement-search">
            <Search
              size={17}
              aria-hidden="true"
            />
            <input
              value={query}
              onChange={(event) => setQuery(event.target.value)}
              placeholder={
                tab === 'history'
                  ? 'Cari ID setoran, tagihan, atau mitra…'
                  : 'Cari mitra atau ID tagihan…'
              }
              aria-label="Cari catatan setoran"
            />
          </label>
          {tab === 'history' && (
            <label className="settlement-month">
              Periode
              <input
                type="month"
                value={month}
                onChange={(event) => setMonth(event.target.value)}
              />
            </label>
          )}
          {(query || month || filter !== 'all') && (
            <button
              className="button outline"
              type="button"
              onClick={() => {
                setQuery('');
                setMonth('');
                setFilter('all');
              }}
            >
              Reset filter
            </button>
          )}
        </div>
        <BrowseStatus
          error={invoices.data ? null : invoices.error}
          loading={invoices.isPending}
          empty={false}
          retry={() => void invoices.refetch()}
        >
          {(tab === 'history' ? historyRows.length : invoiceRows.length) ? (
            <div className="workspace-table-frame">
              <table className="workspace-table settlement-table">
                <thead>
                  <tr>
                    {tab === 'history' ? (
                      <>
                        <th>ID Setoran</th>
                        <th>Arah</th>
                        <th>Mitra</th>
                        <th className="numeric">Jumlah</th>
                        <th>Tanggal pencatatan</th>
                      </>
                    ) : (
                      <>
                        <th>ID Tagihan</th>
                        <th>Mitra</th>
                        <th>Jatuh tempo</th>
                        <th className="numeric">Total tagihan</th>
                        <th className="numeric">Sisa tagihan</th>
                      </>
                    )}
                    <th>Status</th>
                    <th className="settlement-action">Aksi</th>
                  </tr>
                </thead>
                <tbody>
                  {tab === 'history'
                    ? historyRows.map(({ invoice, payment }) => (
                        <tr key={payment.id}>
                          <td>
                            <span
                              className="settlement-id"
                              title={payment.id}
                            >
                              {settlementID(payment.id)}
                            </span>
                          </td>
                          <td>
                            <OperationsStatus tone={invoice.is_producer ? 'green' : 'orange'}>
                              {invoice.is_producer ? 'Masuk' : 'Keluar'}
                            </OperationsStatus>
                          </td>
                          <td>
                            <strong>
                              {invoice.is_producer ? invoice.retailer_name : invoice.producer_name}
                            </strong>
                          </td>
                          <td className="numeric">{money.format(payment.amount)}</td>
                          <td>{settlementDate(payment.created_at)}</td>
                          <td>
                            <PaymentStatus payment={payment} />
                          </td>
                          <td className="settlement-action">
                            <DetailButton
                              onClick={() => setDetailID(invoice.id)}
                              label={'setoran ' + settlementID(payment.id)}
                            />
                          </td>
                        </tr>
                      ))
                    : invoiceRows.map((invoice) => (
                        <tr key={invoice.id}>
                          <td>
                            <span
                              className="settlement-id"
                              title={invoice.id}
                            >
                              {settlementID(invoice.id)}
                            </span>
                          </td>
                          <td>
                            <strong>
                              {invoice.is_producer ? invoice.retailer_name : invoice.producer_name}
                            </strong>
                          </td>
                          <td>{settlementDate(invoice.due_date)}</td>
                          <td className="numeric">{money.format(invoice.total_amount)}</td>
                          <td className="numeric">{money.format(invoiceRemaining(invoice))}</td>
                          <td>
                            <InvoiceStatus invoice={invoice} />
                          </td>
                          <td className="settlement-action">
                            <DetailButton
                              onClick={() => setDetailID(invoice.id)}
                              label={'tagihan ' + settlementID(invoice.id)}
                            />
                          </td>
                        </tr>
                      ))}
                </tbody>
              </table>
            </div>
          ) : (
            <div className="settlement-empty">
              <FileText
                size={34}
                aria-hidden="true"
              />
              <h3>
                {query || month || filter !== 'all'
                  ? 'Tidak ada catatan yang cocok'
                  : tab === 'outgoing'
                    ? 'Belum ada tagihan keluar'
                    : tab === 'history'
                      ? 'Belum ada riwayat setoran'
                      : 'Belum ada tagihan masuk'}
              </h3>
              <p>
                {query || month || filter !== 'all'
                  ? 'Coba kata pencarian atau filter lainnya.'
                  : tab === 'outgoing'
                    ? 'Tagihan dapat diterbitkan dari penjualan produk titipan yang belum ditagihkan.'
                    : tab === 'history'
                      ? 'Pembayaran yang dicatat akan tampil di sini beserta status konfirmasinya.'
                      : 'Tagihan dari produsen mitra akan tampil di sini.'}
              </p>
              {tab === 'outgoing' && eligible.length > 0 && (
                <button
                  className="button primary"
                  type="button"
                  onClick={() => setOverlay({ kind: 'create' })}
                >
                  <Plus size={17} />
                  Terbitkan Tagihan
                </button>
              )}
            </div>
          )}
          <p className="settlement-count">
            Menampilkan {tab === 'history' ? historyRows.length : invoiceRows.length} dari{' '}
            {tab === 'history' ? history.length : source.length} catatan
          </p>
        </BrowseStatus>
      </section>
      <details className="settlement-flow">
        <summary>Alur proses setoran konsinyasi</summary>
        <ol>
          <li>Produsen menerbitkan tagihan dari penjualan produk titipan.</li>
          <li>Toko membayar kepada produsen di luar Lokama.</li>
          <li>Toko mencatat nominal, metode, dan referensi setoran.</li>
          <li>Produsen memeriksa pembayaran lalu mengonfirmasi penerimaan.</li>
          <li>Sisa tagihan diperbarui. Tagihan lunas setelah seluruh nominal dikonfirmasi.</li>
        </ol>
      </details>
      {selected && (
        <SettlementDialog
          title="Detail Tagihan"
          drawer
          busy={pending}
          onClose={() => setDetailID('')}
        >
          {action.feedback}
          <div className="settlement-invoice-identity">
            <div>
              <small>ID Tagihan</small>
              <strong title={selected.id}>{settlementID(selected.id)}</strong>
            </div>
            <InvoiceStatus invoice={selected} />
          </div>
          <dl className="settlement-facts">
            <div>
              <dt>Mitra</dt>
              <dd>{selected.is_producer ? selected.retailer_name : selected.producer_name}</dd>
            </div>
            <div>
              <dt>Periode penjualan</dt>
              <dd>
                {settlementDate(selected.period_start)} – {settlementDate(selected.period_end)}
              </dd>
            </div>
            <div>
              <dt>Jatuh tempo</dt>
              <dd>{settlementDate(selected.due_date)}</dd>
            </div>
            <div>
              <dt>Total tagihan</dt>
              <dd>
                <strong>{money.format(selected.total_amount)}</strong>
              </dd>
            </div>
            <div>
              <dt>Setoran dikonfirmasi</dt>
              <dd>{money.format(selected.confirmed_amount)}</dd>
            </div>
            <div>
              <dt>Menunggu konfirmasi</dt>
              <dd>{money.format(selected.pending_amount)}</dd>
            </div>
            <div>
              <dt>Sisa tagihan</dt>
              <dd>
                <strong>{money.format(invoiceRemaining(selected))}</strong>
              </dd>
            </div>
          </dl>
          <h3>Rincian Produk</h3>
          {selected.items?.length ? (
            <div className="workspace-table-frame">
              <table className="workspace-table settlement-item-table">
                <thead>
                  <tr>
                    <th>Produk</th>
                    <th className="numeric">Terjual</th>
                    <th className="numeric">Bagian toko</th>
                    <th className="numeric">Nilai setoran</th>
                  </tr>
                </thead>
                <tbody>
                  {selected.items.map((item, index) => (
                    <tr key={index}>
                      <td>
                        {item.product_name}
                        {item.adjustments !== 0 && (
                          <small>Penyesuaian {money.format(item.adjustments)}</small>
                        )}
                      </td>
                      <td className="numeric">
                        {item.quantity} {item.unit}
                      </td>
                      <td className="numeric">
                        {item.unit_sale_price > 0
                          ? (
                              ((item.unit_sale_price - item.unit_settlement_price) /
                                item.unit_sale_price) *
                              100
                            ).toLocaleString('id-ID', { maximumFractionDigits: 1 }) + '%'
                          : '—'}
                      </td>
                      <td className="numeric">{money.format(item.amount)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          ) : (
            <p>Rincian produk belum tersedia.</p>
          )}
          <h3 className="settlement-history-title">Riwayat</h3>
          <ol className="settlement-timeline">
            <li>
              <strong>Tagihan diterbitkan</strong>
              <small>{settlementDate(selected.created_at)}</small>
            </li>
            {selected.payments.map((payment) => (
              <li key={payment.id}>
                <div className="settlement-payment-heading">
                  <strong>{money.format(payment.amount)}</strong>
                  <PaymentStatus payment={payment} />
                </div>
                <small>
                  Dicatat {settlementDate(payment.created_at)} ·{' '}
                  {paymentMethods[payment.method] || payment.method}
                </small>
                {payment.decided_at && (
                  <small>
                    {payment.status === 'confirmed' ? 'Dikonfirmasi' : 'Ditolak'}{' '}
                    {settlementDate(payment.decided_at)}
                  </small>
                )}
                {payment.reference && <p>Referensi: {payment.reference}</p>}
                {payment.reason && <p>Alasan penolakan: {payment.reason}</p>}
                <PaymentEvidence
                  payment={payment}
                  token={token}
                  isProducer={selected.is_producer}
                />
                {selected.is_producer && payment.status === 'reported' && (
                  <div className="actions settlement-payment-actions">
                    <button
                      type="button"
                      className="button primary"
                      disabled={pending}
                      onClick={() =>
                        setOverlay({
                          kind: 'confirm',
                          invoiceID: selected.id,
                          paymentID: payment.id,
                        })
                      }
                    >
                      Konfirmasi penerimaan
                    </button>
                    <button
                      type="button"
                      className="button outline"
                      disabled={pending}
                      onClick={() =>
                        setOverlay({
                          kind: 'reject',
                          invoiceID: selected.id,
                          paymentID: payment.id,
                        })
                      }
                    >
                      Tolak
                    </button>
                  </div>
                )}
              </li>
            ))}
          </ol>
          {!selected.is_producer && reportableAmount(selected) > 0 && (
            <div className="consignment-detail-actions">
              <button
                type="button"
                className="button primary"
                onClick={() => setOverlay({ kind: 'report', invoiceID: selected.id })}
              >
                <Banknote size={17} />
                Catat Setoran
              </button>
            </div>
          )}
        </SettlementDialog>
      )}
      {overlay?.kind === 'create' && (
        <SettlementDialog
          title="Terbitkan Tagihan"
          busy={pending}
          onClose={() => setOverlay(null)}
        >
          {action.feedback}
          <GenerateInvoice
            partners={eligible}
            token={token}
            accountID={accountID}
            pending={pending}
            onCancel={() => setOverlay(null)}
            onSubmit={async (payload) => {
              if (
                await action.send('/invoices/generate', payload, 'Tagihan konsinyasi diterbitkan.')
              ) {
                setOverlay(null);
                changeTab('outgoing');
              }
            }}
          />
        </SettlementDialog>
      )}
      {overlay?.kind === 'report' && (
        <SettlementDialog
          title="Catat Setoran"
          busy={pending}
          onClose={() => setOverlay(null)}
        >
          {action.feedback}
          <ReportPayment
            invoices={incoming}
            initialID={overlay.invoiceID}
            pending={pending}
            onCancel={() => setOverlay(null)}
            onSubmit={async (id, payload) => {
              if (
                await action.send(
                  '/invoices/' + id + '/payments',
                  payload,
                  'Setoran dicatat dan menunggu konfirmasi produsen.',
                )
              )
                setOverlay(null);
            }}
          />
        </SettlementDialog>
      )}
      {overlay &&
        (overlay.kind === 'confirm' || overlay.kind === 'reject') &&
        activeInvoice &&
        activePayment && (
          <SettlementDialog
            title={
              overlay.kind === 'confirm' ? 'Konfirmasi Penerimaan Setoran' : 'Tolak Laporan Setoran'
            }
            busy={pending}
            onClose={() => setOverlay(null)}
          >
            {action.feedback}
            <form
              className="settlement-form"
              onSubmit={(event) => void decide(event)}
            >
              <p>
                {overlay.kind === 'confirm'
                  ? 'Pastikan Anda telah menerima pembayaran dari mitra sebelum mengonfirmasi.'
                  : 'Jelaskan alasan penolakan agar toko dapat meninjau catatan pembayarannya.'}
              </p>
              <dl className="settlement-preview">
                <div>
                  <dt>ID Tagihan</dt>
                  <dd>{settlementID(activeInvoice.id)}</dd>
                </div>
                <div>
                  <dt>Mitra</dt>
                  <dd>{activeInvoice.retailer_name}</dd>
                </div>
                <div>
                  <dt>Jumlah setoran</dt>
                  <dd>
                    <strong>{money.format(activePayment.amount)}</strong>
                  </dd>
                </div>
                <div>
                  <dt>Dicatat pada</dt>
                  <dd>{settlementDate(activePayment.created_at)}</dd>
                </div>
              </dl>
              {overlay.kind === 'reject' && (
                <label>
                  Alasan penolakan
                  <textarea
                    name="reason"
                    required
                    minLength={1}
                    maxLength={300}
                    rows={3}
                  />
                </label>
              )}
              {activePayment.status !== 'reported' && (
                <Notice>Setoran ini sudah diputuskan. Periksa riwayat terbaru.</Notice>
              )}
              {overlay.kind === 'confirm' && (
                <p className="settlement-help">
                  Sisa tagihan berkurang setelah konfirmasi. Status menjadi Lunas jika seluruh
                  tagihan sudah dibayar.
                </p>
              )}
              <footer>
                <button
                  type="button"
                  className="button outline"
                  disabled={pending}
                  onClick={() => setOverlay(null)}
                >
                  Batal
                </button>
                <button
                  className="button primary"
                  disabled={pending || activePayment.status !== 'reported'}
                >
                  {pending
                    ? 'Menyimpan…'
                    : overlay.kind === 'confirm'
                      ? 'Konfirmasi Penerimaan'
                      : 'Tolak Setoran'}
                </button>
              </footer>
            </form>
          </SettlementDialog>
        )}
    </div>
  );
}

function PaymentStatus({ payment }: { payment: SettlementPayment }) {
  return (
    <OperationsStatus
      tone={
        payment.status === 'confirmed'
          ? 'green'
          : payment.status === 'reported'
            ? 'orange'
            : 'neutral'
      }
    >
      {paymentLabels[payment.status]}
    </OperationsStatus>
  );
}
function DetailButton({ onClick, label }: { onClick: () => void; label: string }) {
  return (
    <button
      type="button"
      className="button outline"
      aria-haspopup="dialog"
      aria-label={'Detail ' + label}
      onClick={(event) => {
        event.currentTarget.focus();
        onClick();
      }}
    >
      Detail
    </button>
  );
}

function GenerateInvoice({
  partners,
  token,
  accountID,
  pending,
  onCancel,
  onSubmit,
}: Props & {
  partners: SettlementPartner[];
  pending: boolean;
  onCancel: () => void;
  onSubmit: (payload: {
    partnership_id: string;
    period_start: string;
    period_end: string;
  }) => Promise<void>;
}) {
  const [partnership, setPartnership] = useState('');
  const [start, setStart] = useState('');
  const [end, setEnd] = useState('');
  const range = (Date.parse(end) - Date.parse(start)) / 86400000;
  const valid = Boolean(partnership && start && end && range >= 0 && range <= 90);
  const preview = usePrivate<{
    sales_gross: number;
    retailer_share: number;
    adjustments: number;
    total_amount: number;
  }>(
    '/invoices/preview?' + new URLSearchParams({ partnership, start, end }),
    token,
    accountID,
    valid,
  );
  return (
    <form
      className="settlement-form"
      onSubmit={(event) => {
        event.preventDefault();
        if (valid && preview.data && !preview.isFetching && preview.data.total_amount > 0)
          void onSubmit({ partnership_id: partnership, period_start: start, period_end: end });
      }}
    >
      <p>Buat tagihan berdasarkan penjualan produk konsinyasi yang belum ditagihkan.</p>
      <label>
        Kemitraan
        <select
          required
          value={partnership}
          onChange={(event) => setPartnership(event.target.value)}
        >
          <option value="">Pilih kemitraan produsen</option>
          {partners.map((partner) => (
            <option
              key={partner.id}
              value={partner.id}
            >
              {partner.product_name} · {partner.retailer_name}
            </option>
          ))}
        </select>
      </label>
      <fieldset>
        <legend>Periode penjualan</legend>
        <div className="form-grid">
          <label>
            Awal periode
            <input
              type="date"
              required
              value={start}
              max={end || undefined}
              onChange={(event) => setStart(event.target.value)}
            />
          </label>
          <label>
            Akhir periode
            <input
              type="date"
              required
              value={end}
              min={start || undefined}
              onChange={(event) => setEnd(event.target.value)}
            />
          </label>
        </div>
        <small>Rentang maksimal 90 hari.</small>
      </fieldset>
      {start && end && !valid && partnership && (
        <Notice error>Pilih periode berurutan dengan rentang maksimal 90 hari.</Notice>
      )}
      <div className="settlement-preview">
        <h3>Ringkasan Tagihan</h3>
        {!valid ? (
          <p>Pilih kemitraan dan periode untuk melihat nominal tagihan.</p>
        ) : (
          <BrowseStatus
            loading={preview.isFetching}
            error={preview.error}
            empty={false}
            retry={() => void preview.refetch()}
          >
            {preview.data && (
              <dl>
                <div>
                  <dt>Penjualan produk titipan</dt>
                  <dd>{money.format(preview.data.sales_gross)}</dd>
                </div>
                <div>
                  <dt>Bagian toko</dt>
                  <dd>−{money.format(preview.data.retailer_share)}</dd>
                </div>
                <div>
                  <dt>Penyesuaian</dt>
                  <dd>{money.format(preview.data.adjustments)}</dd>
                </div>
                <div className="settlement-preview-total">
                  <dt>Total tagihan</dt>
                  <dd>{money.format(preview.data.total_amount)}</dd>
                </div>
              </dl>
            )}
            {preview.data && preview.data.total_amount <= 0 && (
              <p>Belum ada kewajiban positif yang bisa ditagihkan pada periode ini.</p>
            )}
          </BrowseStatus>
        )}
      </div>
      <footer>
        <button
          className="button outline"
          type="button"
          disabled={pending}
          onClick={onCancel}
        >
          Batal
        </button>
        <button
          className="button primary"
          disabled={
            pending ||
            !valid ||
            preview.isFetching ||
            !preview.data ||
            preview.data.total_amount <= 0
          }
        >
          {pending ? 'Menerbitkan…' : 'Terbitkan Tagihan'}
        </button>
      </footer>
    </form>
  );
}

function ReportPayment({
  invoices,
  initialID,
  pending,
  onCancel,
  onSubmit,
}: {
  invoices: SettlementInvoice[];
  initialID: string;
  pending: boolean;
  onCancel: () => void;
  onSubmit: (
    id: string,
    payload: { amount: number; method: string; reference: string },
  ) => Promise<void>;
}) {
  const [invoiceID, setInvoiceID] = useState(initialID);
  const [method, setMethod] = useState<PaymentMethodCode>('transfer');
  const [amountInput, setAmountInput] = useState('');
  const invoice = invoices.find((item) => item.id === invoiceID);
  const available = invoice ? reportableAmount(invoice) : 0;
  const displayAmount = Number(amountInput) > 0 ? Number(amountInput) : available;
  return (
    <form
      className="settlement-form"
      onSubmit={(event) => {
        event.preventDefault();
        const fields = new FormData(event.currentTarget);
        const amount = Number(amountInput);
        if (invoice && amount > 0 && amount <= available)
          void onSubmit(invoiceID, {
            amount,
            method,
            reference: String(fields.get('reference') || '').trim(),
          });
      }}
    >
      <p>
        Catat pembayaran yang sudah dilakukan di luar Lokama. Produsen akan mengonfirmasi
        penerimaannya.
      </p>
      <label>
        Tagihan
        <select
          required
          value={invoiceID}
          onChange={(event) => {
            setInvoiceID(event.target.value);
            setAmountInput('');
          }}
        >
          <option value="">Pilih tagihan</option>
          {invoices
            .filter((item) => reportableAmount(item) > 0 || item.id === invoiceID)
            .map((item) => (
              <option
                value={item.id}
                key={item.id}
              >
                {settlementID(item.id)} · {item.producer_name}
              </option>
            ))}
        </select>
      </label>
      {invoice && (
        <p className="settlement-help">
          Bisa dicatat {money.format(available)}. Setoran yang menunggu konfirmasi sudah
          diperhitungkan.
        </p>
      )}
      <label>
        <span className="cashier-cash-label">
          Jumlah setoran (Rp)
          {invoice && available > 0 && (
            <button
              type="button"
              className="text-link"
              disabled={pending}
              onClick={() => setAmountInput(String(available))}
            >
              Bayar maksimal
            </button>
          )}
        </span>
        <input
          key={invoiceID}
          type="number"
          name="amount"
          required
          min={1}
          max={available}
          value={amountInput}
          onChange={(event) => setAmountInput(event.target.value)}
          disabled={!invoice || available <= 0}
        />
      </label>
      <PaymentMethodPills
        name="method"
        value={method}
        disabled={pending}
        onChange={setMethod}
      />
      {invoice && (
        <PaymentChannelPanel
          method={method}
          amount={displayAmount}
          merchantName={invoice.producer_name}
          accountHolder={invoice.producer_name}
          storageKey={'producer-' + invoice.producer_name.toLowerCase().replace(/[^a-z0-9]+/g, '-')}
          savedAccount={{
            bankName: invoice.producer_payment_bank_name,
            accountNumber: invoice.producer_payment_account_number,
            accountHolder: invoice.producer_payment_account_holder,
            qrisMerchantId: invoice.producer_qris_merchant_id,
          }}
          recipientRole="produsen"
          compact
        />
      )}
      <label>
        Referensi / catatan (opsional)
        <textarea
          name="reference"
          maxLength={120}
          rows={3}
        />
      </label>
      <footer>
        <button
          className="button outline"
          type="button"
          disabled={pending}
          onClick={onCancel}
        >
          Batal
        </button>
        <button
          className="button primary"
          disabled={pending || !invoice || available <= 0}
        >
          {pending ? 'Menyimpan…' : 'Simpan Setoran'}
        </button>
      </footer>
    </form>
  );
}
