import { useId, useRef, useState, type FormEvent } from 'react';
import {
  ArrowLeft,
  ClipboardCheck,
  Clock3,
  History,
  PackageCheck,
  Plus,
  Search,
  X,
} from 'lucide-react';
import { Link, useSearchParams } from 'react-router-dom';
import { BrowseStatus } from '../../shared/components/BrowseStatus';
import { useConfirmDialog } from '../../shared/components/ConfirmDialog';
import { usePrivate } from '../../shared/hooks/usePrivate';
import { useTradeAction } from '../../shared/hooks/useTradeAction';
import {
  InventoryBadge,
  InventoryEmpty,
  InventoryPager,
  InventoryProduct,
  inventoryPageSize,
} from './InventoryUI';
import { displayDate, quantityFormat as n, searchBatch, type Inventory } from './inventory-data';

type Reconciliation = {
  id: string;
  shipment_id: string;
  product_name: string;
  lot_code: string;
  expected_quantity: number;
  actual_quantity: number;
  reason: string;
  status: string;
  version: number;
  is_retailer: boolean;
  created_at: string;
};
const states: Record<string, string> = {
  pending: 'Menunggu persetujuan',
  approved: 'Disetujui',
  rejected: 'Ditolak',
  posted: 'Selesai',
};
const tone = (status: string) =>
  status === 'posted'
    ? 'green'
    : status === 'rejected'
      ? 'red'
      : status === 'approved'
        ? 'blue'
        : 'amber';
export function InventoryReconciliation({
  token,
  accountID,
  inventory,
}: {
  token: string;
  accountID: string;
  inventory: { data?: Inventory; isPending: boolean; error: Error | null; refetch: () => unknown };
}) {
  const result = usePrivate<Reconciliation[]>('/reconciliations', token, accountID);
  const action = useTradeAction(token);
  const [params] = useSearchParams();
  const history = params.get('view') === 'history';
  const [search, setSearch] = useState('');
  const [status, setStatus] = useState('');
  const [page, setPage] = useState(1);
  const [selection, setSelection] = useState('');
  const [open, setOpen] = useState(false);
  const { confirm, dialog: confirmDialog } = useConfirmDialog();
  const modal = useRef<HTMLDialogElement>(null);
  const title = useId();
  const incoming = inventory.data?.incoming ?? [];
  const rows = incoming.filter((batch) => searchBatch(batch, search));
  const records = (result.data ?? []).filter(
    (item) =>
      `${item.product_name} ${item.lot_code} ${item.reason}`
        .toLocaleLowerCase('id-ID')
        .includes(search.trim().toLocaleLowerCase('id-ID')) &&
      (!status || item.status === status),
  );
  const total = history ? records.length : rows.length;
  const current = Math.min(page, Math.max(1, Math.ceil(total / inventoryPageSize)));
  const start = (current - 1) * inventoryPageSize;
  const selected = incoming.find((batch) => batch.id === selection);
  const active = (shipmentID: string) =>
    result.data?.find(
      (item) =>
        item.shipment_id === shipmentID &&
        (item.status === 'pending' || item.status === 'approved'),
    );
  const canCreate = incoming.some((batch) => batch.available_quantity > 0 && !active(batch.id));
  function show(id = '') {
    setSelection(id);
    modal.current?.showModal();
    setOpen(true);
  }
  async function save(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = event.currentTarget,
      fields = new FormData(form);
    if (
      await action.send(
        '/reconciliations',
        {
          shipment_id: selection,
          actual_quantity: Number(fields.get('actual')),
          reason: String(fields.get('reason') || '').trim(),
        },
        'Hasil hitung fisik dikirim untuk persetujuan produsen.',
      )
    ) {
      form.reset();
      modal.current?.close();
    }
  }
  async function transition(item: Reconciliation, command: string, label: string) {
    const ok = await confirm({
      title: label + '?',
      message: `Konfirmasi "${label}" untuk ${item.product_name} (${item.lot_code}).`,
      confirmLabel: label,
      danger: command === 'reject',
    });
    if (ok)
      await action.send(
        `/reconciliations/${item.id}/${command}`,
        { expected_version: item.version },
        'Status rekonsiliasi diperbarui.',
      );
  }
  return (
    <>
      {confirmDialog}
      {!open && action.feedback}
      {history ? (
        <Link
          className="inventory-back"
          to="/app/konsinyasi/rekonsiliasi"
        >
          <ArrowLeft size={17} />
          Kembali ke rekonsiliasi
        </Link>
      ) : (
        <dl className="inventory-recon-summary">
          <div>
            <span className="report-metric-icon">
              <PackageCheck
                size={23}
                aria-hidden="true"
              />
            </span>
            <div>
              <dt>Batch titipan masuk</dt>
              <dd>{inventory.data ? n.format(incoming.length) : '—'}</dd>
            </div>
          </div>
          <div>
            <span className="report-metric-icon">
              <Clock3
                size={23}
                aria-hidden="true"
              />
            </span>
            <div>
              <dt>Pengajuan aktif</dt>
              <dd>
                {result.data
                  ? n.format(
                      result.data.filter(
                        (item) => item.status === 'pending' || item.status === 'approved',
                      ).length,
                    )
                  : '—'}
              </dd>
            </div>
          </div>
          <div>
            <span className="report-metric-icon">
              <ClipboardCheck
                size={23}
                aria-hidden="true"
              />
            </span>
            <div>
              <dt>Rekonsiliasi selesai</dt>
              <dd>
                {result.data
                  ? n.format(result.data.filter((item) => item.status === 'posted').length)
                  : '—'}
              </dd>
            </div>
          </div>
        </dl>
      )}
      <section className="inventory-panel">
        <header className="inventory-panel-heading">
          <div>
            <h2>{history ? 'Riwayat Rekonsiliasi' : 'Rekonsiliasi Stok'}</h2>
            <p>
              {history
                ? 'Riwayat hasil hitung fisik dan persetujuan stok titipan.'
                : 'Catat kekurangan stok titipan masuk untuk ditinjau produsen.'}
            </p>
          </div>
          {history ? (
            <button
              className="button primary inventory-primary"
              type="button"
              disabled={!canCreate || result.isPending}
              onClick={() => show()}
            >
              <Plus size={16} />
              Catat Fisik
            </button>
          ) : (
            <Link
              className="button outline"
              to="/app/konsinyasi/rekonsiliasi?view=history"
            >
              <History size={16} />
              Riwayat
            </Link>
          )}
        </header>
        <div className="inventory-filterbar">
          <label className="inventory-search">
            <span className="sr-only">Cari rekonsiliasi</span>
            <Search
              size={16}
              aria-hidden="true"
            />
            <input
              type="search"
              placeholder="Cari produk, kode batch, atau catatan…"
              value={search}
              onChange={(event) => {
                setSearch(event.target.value);
                setPage(1);
              }}
            />
          </label>
          {history && (
            <label>
              <span className="sr-only">Status rekonsiliasi</span>
              <select
                value={status}
                onChange={(event) => {
                  setStatus(event.target.value);
                  setPage(1);
                }}
              >
                <option value="">Semua status</option>
                {Object.entries(states).map(([value, label]) => (
                  <option
                    value={value}
                    key={value}
                  >
                    {label}
                  </option>
                ))}
              </select>
            </label>
          )}
        </div>
        <BrowseStatus
          loading={result.isPending || (!history && inventory.isPending)}
          error={result.error || (!history ? inventory.error : null)}
          empty={false}
          retry={() => {
            void result.refetch();
            if (!history) void inventory.refetch();
          }}
        >
          {total ? (
            <>
              <div className="inventory-table-scroll">
                <table className="inventory-table">
                  <caption className="sr-only">
                    {history ? 'Riwayat rekonsiliasi' : 'Hitung fisik persediaan titipan'}
                  </caption>
                  <thead>
                    <tr>
                      {history ? (
                        <>
                          <th>Tanggal</th>
                          <th>Produk / batch</th>
                        </>
                      ) : (
                        <th>Produk</th>
                      )}
                      <th className="numeric">Stok sistem</th>
                      <th className="numeric">Stok fisik</th>
                      <th className="numeric">Selisih</th>
                      <th>Status</th>
                      {history && <th>Catatan</th>}
                      <th>Aksi</th>
                    </tr>
                  </thead>
                  <tbody>
                    {history
                      ? records.slice(start, start + inventoryPageSize).map((item) => (
                          <tr key={item.id}>
                            <td className="inventory-nowrap">{displayDate(item.created_at)}</td>
                            <th scope="row">
                              {item.product_name}
                              <small>{item.lot_code}</small>
                            </th>
                            <td className="numeric">{n.format(item.expected_quantity)}</td>
                            <td className="numeric">{n.format(item.actual_quantity)}</td>
                            <td
                              className="numeric inventory-delta"
                              data-negative={item.actual_quantity < item.expected_quantity}
                            >
                              {n.format(item.actual_quantity - item.expected_quantity)}
                            </td>
                            <td>
                              <InventoryBadge tone={tone(item.status)}>
                                {states[item.status] || item.status}
                              </InventoryBadge>
                            </td>
                            <td className="inventory-reason">{item.reason}</td>
                            <td>
                              <div className="inventory-recon-actions">
                                {!item.is_retailer &&
                                  (item.status === 'pending' || item.status === 'approved') && (
                                    <>
                                      {item.status === 'pending' && (
                                        <button
                                          type="button"
                                          disabled={Boolean(action.pending)}
                                          onClick={() =>
                                            void transition(item, 'approve', 'Setujui')
                                          }
                                        >
                                          Setujui
                                        </button>
                                      )}
                                      <button
                                        type="button"
                                        disabled={Boolean(action.pending)}
                                        onClick={() => void transition(item, 'reject', 'Tolak')}
                                      >
                                        Tolak
                                      </button>
                                    </>
                                  )}
                                {item.is_retailer && item.status === 'approved' && (
                                  <button
                                    type="button"
                                    disabled={Boolean(action.pending)}
                                    onClick={() =>
                                      void transition(item, 'post', 'Terapkan selisih')
                                    }
                                  >
                                    Terapkan
                                  </button>
                                )}
                                {(item.status === 'posted' ||
                                  item.status === 'rejected' ||
                                  (item.status === 'pending' && item.is_retailer)) && (
                                  <span className="inventory-muted">
                                    {item.status === 'pending' ? 'Menunggu produsen' : '—'}
                                  </span>
                                )}
                              </div>
                            </td>
                          </tr>
                        ))
                      : rows.slice(start, start + inventoryPageSize).map((batch) => {
                          const record = active(batch.id);
                          const valid = record?.expected_quantity === batch.available_quantity;
                          return (
                            <tr key={batch.id}>
                              <th scope="row">
                                <InventoryProduct
                                  batch={batch}
                                  token={token}
                                />
                                <small>{batch.lot_code}</small>
                              </th>
                              <td className="numeric">
                                {n.format(batch.available_quantity)}
                                <small>{batch.unit}</small>
                              </td>
                              <td className="numeric">
                                {valid ? n.format(record.actual_quantity) : '—'}
                              </td>
                              <td
                                className="numeric inventory-delta"
                                data-negative={
                                  valid && record.actual_quantity < record.expected_quantity
                                }
                              >
                                {valid
                                  ? n.format(record.actual_quantity - record.expected_quantity)
                                  : '—'}
                              </td>
                              <td>
                                <InventoryBadge tone={record ? tone(record.status) : 'neutral'}>
                                  {record
                                    ? valid
                                      ? states[record.status]
                                      : 'Saldo berubah'
                                    : 'Belum dihitung'}
                                </InventoryBadge>
                              </td>
                              <td>
                                {record ? (
                                  <Link
                                    className="inventory-text-button"
                                    to="/app/konsinyasi/rekonsiliasi?view=history"
                                  >
                                    Tinjau
                                  </Link>
                                ) : (
                                  <button
                                    type="button"
                                    className="inventory-text-button"
                                    disabled={batch.available_quantity <= 0}
                                    onClick={() => show(batch.id)}
                                  >
                                    Catat fisik
                                  </button>
                                )}
                              </td>
                            </tr>
                          );
                        })}
                  </tbody>
                </table>
              </div>
              <InventoryPager
                page={current}
                total={total}
                onChange={setPage}
              />
            </>
          ) : (
            <InventoryEmpty>
              {search || status
                ? 'Tidak ada hasil yang cocok dengan pencarian atau filter.'
                : history
                  ? 'Belum ada riwayat rekonsiliasi.'
                  : 'Belum ada batch titipan masuk untuk dihitung. Pengajuan dari mitra dapat dilihat pada Riwayat.'}
            </InventoryEmpty>
          )}
        </BrowseStatus>
        <p className="inventory-table-note">
          Rekonsiliasi mencatat kekurangan stok titipan. Selisih diterapkan setelah produsen
          menyetujui. Riwayat memuat hingga 100 pengajuan terbaru.
        </p>
      </section>
      <dialog
        ref={modal}
        className="inventory-modal"
        aria-labelledby={title}
        onClose={() => setOpen(false)}
        onCancel={(event) => {
          if (action.pending) event.preventDefault();
        }}
      >
        <header>
          <span className="inventory-modal-icon">
            <ClipboardCheck size={26} />
          </span>
          <div>
            <h2 id={title}>Catat Hitung Fisik</h2>
            <p>Ajukan selisih stok titipan kepada produsen.</p>
          </div>
          <button
            className="inventory-modal-close"
            type="button"
            aria-label="Tutup form hitung fisik"
            disabled={Boolean(action.pending)}
            onClick={() => modal.current?.close()}
          >
            <X size={20} />
          </button>
        </header>
        <form onSubmit={save}>
          {open && action.feedback}
          <fieldset disabled={Boolean(action.pending)}>
            <label>
              Batch titipan
              <select
                required
                value={selection}
                onChange={(event) => setSelection(event.target.value)}
              >
                <option
                  value=""
                  disabled
                >
                  Pilih batch titipan masuk
                </option>
                {incoming
                  .filter((batch) => batch.available_quantity > 0 && !active(batch.id))
                  .map((batch) => (
                    <option
                      key={batch.id}
                      value={batch.id}
                    >
                      {batch.product_name} · {batch.lot_code}
                    </option>
                  ))}
              </select>
            </label>
            {selected && (
              <p className="inventory-count-note">
                Stok sistem:{' '}
                <strong>
                  {n.format(selected.available_quantity)} {selected.unit}
                </strong>
              </p>
            )}
            <label>
              Jumlah fisik siap jual
              <input
                name="actual"
                type="number"
                required
                min={0}
                max={selected ? selected.available_quantity - 1 : undefined}
                step={1}
              />
              <small>Isi jumlah aktual yang lebih sedikit dari stok sistem.</small>
            </label>
            <label>
              Catatan selisih
              <textarea
                name="reason"
                required
                minLength={3}
                maxLength={500}
                rows={3}
                placeholder="Jelaskan hasil pengecekan stok…"
              />
            </label>
          </fieldset>
          <footer>
            <button
              className="button outline"
              type="button"
              disabled={Boolean(action.pending)}
              onClick={() => modal.current?.close()}
            >
              Batal
            </button>
            <button
              className="button primary"
              type="submit"
              disabled={Boolean(action.pending) || !selected}
            >
              {action.pending ? 'Mengirim…' : 'Kirim Pengajuan'}
            </button>
          </footer>
        </form>
      </dialog>
    </>
  );
}
