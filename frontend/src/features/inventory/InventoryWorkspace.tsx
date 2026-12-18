import { useEffect, useId, useRef, useState, type FormEvent } from 'react';
import {
  ArrowLeft,
  ArrowDownUp,
  Box,
  CalendarDays,
  ClipboardCheck,
  Clock3,
  Eye,
  MoreHorizontal,
  Package,
  PackageCheck,
  Plus,
  Search,
  SlidersHorizontal,
  Trash2,
  TriangleAlert,
  Truck,
  X,
} from 'lucide-react';
import { useQueryClient } from '@tanstack/react-query';
import { Link, useLocation, useNavigate, useSearchParams } from 'react-router-dom';
import { WorkspacePageHeading } from '../workspace/WorkspacePageHeading';
import { BrowseStatus } from '../../shared/components/BrowseStatus';
import { useConfirmDialog } from '../../shared/components/ConfirmDialog';
import { Notice } from '../../shared/components/Notice';
import { usePrivate } from '../../shared/hooks/usePrivate';
import { useTradeAction } from '../../shared/hooks/useTradeAction';
import { api, type Product } from '../../shared/lib/api';
import { categoryLabel } from '../../shared/lib/categories';
import { InventoryReconciliation } from './InventoryReconciliation';
import {
  InventoryBadge,
  InventoryEmpty,
  InventoryPager,
  InventoryProduct,
  inventoryPageSize,
} from './InventoryUI';
import {
  allBatches,
  batchStatus,
  businessDate,
  displayDate,
  expiryDays,
  movementLabels,
  quantityFormat as n,
  searchBatch,
  type Inventory,
  type InventoryView,
  type Movement,
  type PositionedBatch,
  type StockPosition,
} from './inventory-data';
import './inventory-workspace.css';

const tabs = [
  { key: 'own', label: 'Stok Sendiri', icon: Box, to: '/app/stok' },
  { key: 'incoming', label: 'Titipan Masuk', icon: PackageCheck, to: '/app/stok?view=incoming' },
  { key: 'outgoing', label: 'Titipan Keluar', icon: Truck, to: '/app/stok?view=outgoing' },
  { key: 'movements', label: 'Mutasi Stok', icon: ArrowDownUp, to: '/app/stok?view=movements' },
  { key: 'expiry', label: 'Kedaluwarsa', icon: Clock3, to: '/app/stok/kedaluwarsa' },
  {
    key: 'reconciliation',
    label: 'Rekonsiliasi',
    icon: ClipboardCheck,
    to: '/app/konsinyasi/rekonsiliasi',
  },
] as const;
const captions: Record<string, string> = {
  own: 'Daftar persediaan produk milik usaha Anda berdasarkan batch.',
  incoming: 'Daftar produk milik mitra yang dititipkan ke usaha Anda.',
  outgoing: 'Daftar produk milik usaha Anda yang dititipkan ke mitra.',
  movements: 'Riwayat penambahan, pengiriman, dan pengurangan stok.',
  expiry: 'Pantau tanggal kedaluwarsa dan sisa masa simpan setiap batch.',
};
const time = new Intl.DateTimeFormat('id-ID', {
  hour: '2-digit',
  minute: '2-digit',
  timeZone: 'Asia/Jakarta',
});
const statusOptions = [
  ['available', 'Tersedia'],
  ['soon', 'Segera kedaluwarsa'],
  ['expired', 'Kedaluwarsa'],
  ['transit', 'Dalam perjalanan'],
  ['empty', 'Stok habis'],
];
const positionLabel: Record<StockPosition, string> = {
  own: 'Stok sendiri',
  incoming: 'Titipan masuk',
  outgoing: 'Titipan keluar',
};

function MovementTable({ items }: { items: Movement[] }) {
  return (
    <table className="inventory-table">
      <caption className="sr-only">Riwayat mutasi stok</caption>
      <thead>
        <tr>
          <th>Tanggal</th>
          <th>Produk</th>
          <th>Kode batch</th>
          <th>Jenis</th>
          <th className="numeric">Jumlah</th>
          <th>Keterangan</th>
        </tr>
      </thead>
      <tbody>
        {items.map((item) => (
          <tr key={item.id}>
            <td className="inventory-nowrap">
              {displayDate(item.occurred_at)}
              <small>{time.format(new Date(item.occurred_at))} WIB</small>
            </td>
            <th scope="row">{item.product_name}</th>
            <td className="inventory-batch-code">{item.lot_code}</td>
            <td>
              <InventoryBadge tone={item.quantity_delta > 0 ? 'green' : 'amber'}>
                {item.quantity_delta > 0
                  ? 'Penambahan'
                  : item.quantity_delta < 0
                    ? 'Pengurangan'
                    : 'Tidak berubah'}
              </InventoryBadge>
            </td>
            <td
              className="numeric inventory-delta"
              data-negative={item.quantity_delta < 0}
            >
              {item.quantity_delta > 0 ? '+' : ''}
              {n.format(item.quantity_delta)}
              <small>{item.unit}</small>
            </td>
            <td>{movementLabels[item.source_kind] || item.source_kind}</td>
          </tr>
        ))}
      </tbody>
    </table>
  );
}

export function InventoryWorkspace({ token, accountID }: { token: string; accountID: string }) {
  const inventory = usePrivate<Inventory>('/inventory/balances', token, accountID);
  const ledger = usePrivate<Movement[]>('/inventory/ledger', token, accountID);
  const products = usePrivate<Product[]>('/products', token, accountID);
  const [params] = useSearchParams();
  const { pathname } = useLocation();
  const navigate = useNavigate();
  const requested = params.get('view');
  const view: InventoryView = pathname.endsWith('/rekonsiliasi')
    ? 'reconciliation'
    : pathname.endsWith('/kedaluwarsa')
      ? 'expiry'
      : ['incoming', 'outgoing', 'movements'].includes(requested ?? '')
        ? (requested as InventoryView)
        : 'own';
  const [search, setSearch] = useState('');
  const [category, setCategory] = useState('');
  const [status, setStatus] = useState('');
  const [kind, setKind] = useState('');
  const [from, setFrom] = useState('');
  const [until, setUntil] = useState('');
  const [showFilters, setShowFilters] = useState(false);
  const [page, setPage] = useState(1);
  const [detailTab, setDetailTab] = useState<'history' | 'info'>('history');
  const [today, setToday] = useState(businessDate);
  const action = useTradeAction(token);
  const queryClient = useQueryClient();
  const { confirm, dialog: confirmDialog } = useConfirmDialog();
  const [deleteBusy, setDeleteBusy] = useState('');
  const [deleteError, setDeleteError] = useState('');
  const [deleteNotice, setDeleteNotice] = useState('');
  const modal = useRef<HTMLDialogElement>(null);
  const [modalOpen, setModalOpen] = useState(false);
  const modalTitle = useId();
  const receiveModal = useRef<HTMLDialogElement>(null);
  const [receivingBatch, setReceivingBatch] = useState<PositionedBatch | null>(null);
  const receiveTitle = useId();
  const busy = Boolean(action.pending) || Boolean(deleteBusy);
  useEffect(() => {
    setSearch('');
    setCategory('');
    setStatus('');
    setKind('');
    setPage(1);
    setFrom('');
    setUntil('');
    setShowFilters(false);
  }, [view]);
  useEffect(() => {
    const timer = window.setInterval(() => setToday(businessDate()), 60_000);
    return () => window.clearInterval(timer);
  }, []);
  const batches = allBatches(inventory.data);
  const detail = batches.find(
    (batch) =>
      batch.id === params.get('batch') && batch.position === (params.get('position') || 'own'),
  );
  const detailRequested = Boolean(params.get('batch'));
  const activeProducts = products.data?.filter((product) => !product.archived) ?? [];
  const sourceRows =
    view === 'expiry'
      ? batches.filter((batch) => Boolean(batch.expires_on))
      : batches.filter((batch) => batch.position === view);
  const categories = [
    ...new Set(sourceRows.map((batch) => batch.category).filter(Boolean)),
  ] as string[];
  const rows = sourceRows.filter(
    (batch) =>
      searchBatch(batch, search) &&
      (!category || batch.category === category) &&
      (!status || batchStatus(batch, today).key === status) &&
      (!from || (batch.expires_on ?? '') >= from) &&
      (!until || (batch.expires_on ?? '') <= until),
  );
  const movementRows = (ledger.data ?? []).filter(
    (item) =>
      item.bucket !== 'transit' &&
      `${item.product_name} ${item.lot_code}`
        .toLocaleLowerCase('id-ID')
        .includes(search.trim().toLocaleLowerCase('id-ID')) &&
      (!kind || (kind === 'in' ? item.quantity_delta > 0 : item.quantity_delta < 0)) &&
      (!from || businessDate(new Date(item.occurred_at)) >= from) &&
      (!until || businessDate(new Date(item.occurred_at)) <= until),
  );
  const detailMovements = (ledger.data ?? []).filter(
    (item) =>
      detail &&
      item.bucket !== 'transit' &&
      (detail.position === 'own'
        ? item.batch_id === detail.id && item.bucket === 'own'
        : item.shipment_id === detail.id),
  );
  const relevantRows = detailRequested
    ? detailMovements
    : view === 'movements'
      ? movementRows
      : rows;
  const currentPage = Math.min(
    page,
    Math.max(1, Math.ceil(relevantRows.length / inventoryPageSize)),
  );
  const start = (currentPage - 1) * inventoryPageSize;
  const localBatches = batches.filter((batch) => batch.position !== 'outgoing');
  const attention = localBatches.filter((batch) => {
    const days = expiryDays(batch.expires_on, today);
    return batch.available_quantity > 0 && days !== null && days <= 14;
  }).length;
  const openDetail = (batch: PositionedBatch) => {
    const next = new URLSearchParams(params);
    next.set('batch', batch.id);
    next.set('position', batch.position);
    navigate({ pathname, search: next.toString() });
    setDetailTab('history');
    setPage(1);
  };
  const closeDetail = () => {
    const next = new URLSearchParams(params);
    next.delete('batch');
    next.delete('position');
    navigate({ pathname, search: next.toString() });
    setPage(1);
  };
  const clearFilters = () => {
    setSearch('');
    setCategory('');
    setStatus('');
    setKind('');
    setFrom('');
    setUntil('');
    setPage(1);
  };
  const resetPage = () => setPage(1);

  async function save(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = event.currentTarget;
    const fields = new FormData(form);
    if (
      await action.send(
        '/inventory/opening-stock',
        {
          product_id: String(fields.get('product_id') || ''),
          lot_code: String(fields.get('lot_code') || '').trim(),
          quantity: Number(fields.get('quantity')),
          expires_on: String(fields.get('expires_on') || ''),
        },
        'Batch baru berhasil dicatat.',
      )
    ) {
      form.reset();
      modal.current?.close();
    }
  }

  function openReceive(batch: PositionedBatch) {
    if (batch.position !== 'incoming' || !(batch.transit_quantity ?? 0)) return;
    setReceivingBatch(batch);
    receiveModal.current?.showModal();
  }

  async function submitReceive(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!receivingBatch) return;
    const fields = new FormData(event.currentTarget);
    const quantity = Number(fields.get('quantity'));
    if (
      await action.send(
        '/shipments/' + encodeURIComponent(receivingBatch.id) + '/receipts',
        {
          expected_version: receivingBatch.version ?? 1,
          quantity,
        },
        'Penerimaan barang tercatat. Stok kini tersedia.',
      )
    ) {
      receiveModal.current?.close();
      setReceivingBatch(null);
    }
  }

  async function removeBatch(batch: PositionedBatch) {
    if (batch.position !== 'own' || busy) return;
    const ok = await confirm({
      title: 'Hapus batch stok?',
      message: `Batch "${batch.lot_code}" (${batch.product_name}, ${n.format(batch.available_quantity)} ${batch.unit}) akan dihapus permanen. Batch yang sudah dipakai penjualan atau titipan tidak dapat dihapus.`,
      confirmLabel: 'Hapus batch',
      danger: true,
    });
    if (!ok) return;
    setDeleteBusy(batch.id);
    setDeleteError('');
    setDeleteNotice('');
    try {
      await api('/inventory/batches/' + encodeURIComponent(batch.id), {
        method: 'DELETE',
        token,
      });
      await queryClient.invalidateQueries({ queryKey: ['trade'] });
      if (detail?.id === batch.id) closeDetail();
      setDeleteNotice(`Batch ${batch.lot_code} berhasil dihapus.`);
    } catch (err) {
      setDeleteError(err instanceof Error ? err.message : 'Gagal menghapus batch stok.');
    } finally {
      setDeleteBusy('');
    }
  }

  return (
    <>
      <WorkspacePageHeading>
        <h1>
          {detailRequested
            ? 'Detail Batch'
            : view === 'reconciliation'
              ? 'Rekonsiliasi Stok'
              : 'Persediaan'}
        </h1>
        <p>
          {detailRequested
            ? 'Informasi batch dan riwayat pergerakan stok.'
            : view === 'reconciliation'
              ? 'Pencocokan stok titipan dengan hasil hitung fisik.'
              : 'Kelola ketersediaan produk, pergerakan stok, dan kondisi persediaan usaha Anda.'}
        </p>
      </WorkspacePageHeading>
      <div className="inventory-workspace">
        {!detailRequested && (
          <>
            <dl
              className="inventory-metrics report-metrics"
              aria-label="Ringkasan persediaan"
            >
              {[
                {
                  label: 'Stok Sendiri',
                  value: inventory.data?.own.length,
                  note: 'Batch tercatat',
                  icon: Box,
                  tone: 'purple',
                  to: '/app/stok',
                },
                {
                  label: 'Titipan Masuk',
                  value: inventory.data?.incoming.length,
                  note: 'Batch tercatat',
                  icon: PackageCheck,
                  tone: 'green',
                  to: '/app/stok?view=incoming',
                },
                {
                  label: 'Titipan Keluar',
                  value: inventory.data?.outgoing.length,
                  note: 'Batch tercatat',
                  icon: Truck,
                  tone: 'purple',
                  to: '/app/stok?view=outgoing',
                },
                {
                  label: 'Perlu Perhatian',
                  value: inventory.data ? attention : undefined,
                  note: 'Kedaluwarsa / ≤14 hari',
                  icon: TriangleAlert,
                  tone: 'amber',
                  to: '/app/stok/kedaluwarsa',
                },
              ].map(({ label, value, note, icon: Icon, tone, to }) => (
                <div
                  key={label}
                  data-tone={tone}
                >
                  <span className="inventory-metric-icon report-metric-icon">
                    <Icon
                      size={24}
                      aria-hidden="true"
                    />
                  </span>
                  <div>
                    <dt>
                      <Link to={to}>{label}</Link>
                    </dt>
                    <dd>{value === undefined ? '—' : n.format(value)}</dd>
                    <span>{note}</span>
                  </div>
                </div>
              ))}
            </dl>
            <nav
              className="inventory-navigation report-tabs"
              aria-label="Bagian persediaan"
            >
              {tabs.map(({ key, label, to }) => (
                <Link
                  key={key}
                  to={to}
                  aria-current={view === key ? 'page' : undefined}
                >
                  {label}
                </Link>
              ))}
            </nav>
          </>
        )}
        {!modalOpen && action.feedback}
        {deleteError && (
          <Notice
            error
            onClose={() => setDeleteError('')}
          >
            {deleteError}
          </Notice>
        )}
        {deleteNotice && <Notice onClose={() => setDeleteNotice('')}>{deleteNotice}</Notice>}
        {detailRequested ? (
          <>
            <button
              type="button"
              className="inventory-back"
              onClick={closeDetail}
            >
              <ArrowLeft
                size={18}
                aria-hidden="true"
              />
              Kembali ke persediaan
            </button>
            <BrowseStatus
              loading={inventory.isPending}
              error={inventory.error}
              empty={false}
              retry={() => void inventory.refetch()}
            >
              {detail ? (
                <>
                  <section className="inventory-panel inventory-batch-summary">
                    <header>
                      <InventoryProduct
                        batch={detail}
                        token={token}
                      />
                      <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                        <InventoryBadge tone={batchStatus(detail, today).tone}>
                          {batchStatus(detail, today).label}
                        </InventoryBadge>
                        {detail.position === 'incoming' && (detail.transit_quantity ?? 0) > 0 && (
                          <button
                            type="button"
                            className="button primary"
                            disabled={busy}
                            onClick={() => openReceive(detail)}
                          >
                            <PackageCheck
                              size={15}
                              aria-hidden="true"
                            />
                            Catat penerimaan
                          </button>
                        )}
                        {detail.position === 'own' && (
                          <button
                            type="button"
                            className="button outline"
                            style={{ color: '#b4233c', borderColor: '#f2c5cf' }}
                            disabled={busy}
                            onClick={() => void removeBatch(detail)}
                          >
                            <Trash2
                              size={15}
                              aria-hidden="true"
                            />
                            Hapus
                          </button>
                        )}
                      </div>
                    </header>
                    <dl>
                      {[
                        ['Kode batch', detail.lot_code, Box],
                        [
                          'Stok saat ini',
                          `${n.format(detail.available_quantity)} ${detail.unit}`,
                          Package,
                        ],
                        [
                          'Tanggal masuk',
                          displayDate(detail.created_at || detail.dispatched_at),
                          CalendarDays,
                        ],
                        ['Kedaluwarsa', displayDate(detail.expires_on), CalendarDays],
                      ].map(([label, value, Icon]) => (
                        <div key={String(label)}>
                          <span>
                            {typeof Icon !== 'string' && (
                              <Icon
                                size={18}
                                aria-hidden="true"
                              />
                            )}
                          </span>
                          <div>
                            <dt>{String(label)}</dt>
                            <dd>{String(value)}</dd>
                          </div>
                        </div>
                      ))}
                    </dl>
                  </section>
                  <section className="inventory-panel">
                    <div
                      className="inventory-detail-tabs"
                      role="group"
                      aria-label="Detail batch"
                    >
                      <button
                        type="button"
                        aria-pressed={detailTab === 'history'}
                        onClick={() => setDetailTab('history')}
                      >
                        Riwayat batch
                      </button>
                      <button
                        type="button"
                        aria-pressed={detailTab === 'info'}
                        onClick={() => setDetailTab('info')}
                      >
                        Informasi tambahan
                      </button>
                    </div>
                    {detailTab === 'history' ? (
                      <BrowseStatus
                        loading={ledger.isPending}
                        error={ledger.error}
                        empty={false}
                        retry={() => void ledger.refetch()}
                      >
                        {detailMovements.length ? (
                          <>
                            <div className="inventory-table-scroll">
                              <MovementTable
                                items={detailMovements.slice(start, start + inventoryPageSize)}
                              />
                            </div>
                            <InventoryPager
                              page={currentPage}
                              total={detailMovements.length}
                              onChange={setPage}
                            />
                            <p className="inventory-table-note">
                              Riwayat berasal dari maksimal 200 mutasi terakhir yang dimuat.
                            </p>
                          </>
                        ) : (
                          <InventoryEmpty>
                            Belum ada mutasi untuk batch ini dalam riwayat yang dimuat.
                          </InventoryEmpty>
                        )}
                      </BrowseStatus>
                    ) : (
                      <dl className="inventory-info">
                        <div>
                          <dt>Kepemilikan</dt>
                          <dd>{positionLabel[detail.position]}</dd>
                        </div>
                        <div>
                          <dt>Mitra</dt>
                          <dd>{detail.partner_name || 'Milik usaha sendiri'}</dd>
                        </div>
                        <div>
                          <dt>Satuan</dt>
                          <dd>{detail.unit}</dd>
                        </div>
                        <div>
                          <dt>Dalam perjalanan</dt>
                          <dd>
                            {n.format(detail.transit_quantity ?? 0)} {detail.unit}
                          </dd>
                        </div>
                      </dl>
                    )}
                  </section>
                </>
              ) : (
                <InventoryEmpty>
                  Batch tidak ditemukan. Kembali ke daftar untuk memilih batch lain.
                </InventoryEmpty>
              )}
            </BrowseStatus>
          </>
        ) : view === 'reconciliation' ? (
          <InventoryReconciliation
            token={token}
            accountID={accountID}
            inventory={inventory}
          />
        ) : (
          <section className="inventory-panel">
            <header className="inventory-panel-heading">
              <div>
                <h2>{tabs.find((tab) => tab.key === view)?.label}</h2>
                <p>{captions[view]}</p>
              </div>
              {view === 'own' && (
                <button
                  type="button"
                  className="button primary inventory-primary"
                  onClick={() => {
                    modal.current?.showModal();
                    setModalOpen(true);
                  }}
                >
                  <Plus
                    size={16}
                    aria-hidden="true"
                  />
                  Catat Stok
                </button>
              )}
            </header>
            <div className="inventory-filterbar">
              <label className="inventory-search">
                <span className="sr-only">Cari produk, mitra, atau kode batch</span>
                <Search
                  size={16}
                  aria-hidden="true"
                />
                <input
                  type="search"
                  placeholder={
                    view === 'incoming' || view === 'outgoing'
                      ? 'Cari produk atau nama mitra…'
                      : 'Cari nama produk atau kode batch…'
                  }
                  value={search}
                  onChange={(e) => {
                    setSearch(e.target.value);
                    resetPage();
                  }}
                  maxLength={100}
                />
              </label>
              {view === 'movements' ? (
                <label>
                  <span className="sr-only">Jenis mutasi</span>
                  <select
                    value={kind}
                    onChange={(e) => {
                      setKind(e.target.value);
                      resetPage();
                    }}
                  >
                    <option value="">Semua jenis</option>
                    <option value="in">Penambahan</option>
                    <option value="out">Pengurangan</option>
                  </select>
                </label>
              ) : (
                <>
                  <label>
                    <span className="sr-only">Kategori produk</span>
                    <select
                      value={category}
                      onChange={(e) => {
                        setCategory(e.target.value);
                        resetPage();
                      }}
                    >
                      <option value="">Semua kategori</option>
                      {categories.map((value) => (
                        <option
                          key={value}
                          value={value}
                        >
                          {categoryLabel(value)}
                        </option>
                      ))}
                    </select>
                  </label>
                  <label>
                    <span className="sr-only">Status batch</span>
                    <select
                      value={status}
                      onChange={(e) => {
                        setStatus(e.target.value);
                        resetPage();
                      }}
                    >
                      <option value="">Semua status</option>
                      {statusOptions.map(([value, label]) => (
                        <option
                          key={value}
                          value={value}
                        >
                          {label}
                        </option>
                      ))}
                    </select>
                  </label>
                </>
              )}
              <button
                type="button"
                className="button outline inventory-filter-button"
                aria-expanded={showFilters}
                onClick={() => setShowFilters(!showFilters)}
              >
                <SlidersHorizontal
                  size={16}
                  aria-hidden="true"
                />
                Filter
              </button>
            </div>
            {showFilters && (
              <div className="inventory-extra-filters">
                <label>
                  {view === 'movements' ? 'Tanggal mutasi dari' : 'Kedaluwarsa dari'}
                  <input
                    type="date"
                    value={from}
                    max={until || undefined}
                    onChange={(e) => {
                      setFrom(e.target.value);
                      resetPage();
                    }}
                  />
                </label>
                <label>
                  Sampai
                  <input
                    type="date"
                    value={until}
                    min={from || undefined}
                    onChange={(e) => {
                      setUntil(e.target.value);
                      resetPage();
                    }}
                  />
                </label>
                <button
                  type="button"
                  className="inventory-text-button"
                  onClick={clearFilters}
                >
                  Reset semua filter
                </button>
              </div>
            )}
            <BrowseStatus
              loading={view === 'movements' ? ledger.isPending : inventory.isPending}
              error={view === 'movements' ? ledger.error : inventory.error}
              empty={false}
              retry={() => void (view === 'movements' ? ledger.refetch() : inventory.refetch())}
            >
              {relevantRows.length ? (
                <>
                  <div className="inventory-table-scroll">
                    {view === 'movements' ? (
                      <MovementTable items={movementRows.slice(start, start + inventoryPageSize)} />
                    ) : (
                      <table className="inventory-table">
                        <caption className="sr-only">
                          {tabs.find((tab) => tab.key === view)?.label} per batch
                        </caption>
                        <thead>
                          <tr>
                            <th>Produk</th>
                            {(view === 'incoming' || view === 'outgoing') && <th>Mitra</th>}
                            <th>Kode batch</th>
                            <th className="numeric">
                              {view === 'outgoing' ? 'Stok di mitra' : 'Stok'}
                            </th>
                            <th>
                              {view === 'incoming' || view === 'outgoing'
                                ? 'Tanggal titipan'
                                : 'Kedaluwarsa'}
                            </th>
                            {view === 'expiry' && <th>Sisa waktu</th>}
                            <th>Status</th>
                            <th className="inventory-row-action">Aksi</th>
                          </tr>
                        </thead>
                        <tbody>
                          {rows.slice(start, start + inventoryPageSize).map((batch) => {
                            const state = batchStatus(batch, today);
                            const days = expiryDays(batch.expires_on, today);
                            return (
                              <tr key={`${batch.position}-${batch.id}`}>
                                <th scope="row">
                                  <button
                                    type="button"
                                    className="inventory-product-link"
                                    onClick={() => openDetail(batch)}
                                  >
                                    <InventoryProduct
                                      batch={batch}
                                      token={token}
                                    />
                                  </button>
                                </th>
                                {(view === 'incoming' || view === 'outgoing') && (
                                  <td>{batch.partner_name || '—'}</td>
                                )}
                                <td className="inventory-batch-code">{batch.lot_code}</td>
                                <td className="numeric">
                                  <strong>{n.format(batch.available_quantity)}</strong> {batch.unit}
                                  {Boolean(batch.transit_quantity) && (
                                    <small>
                                      {n.format(batch.transit_quantity!)} dalam perjalanan
                                    </small>
                                  )}
                                </td>
                                <td className="inventory-nowrap">
                                  {displayDate(
                                    view === 'incoming' || view === 'outgoing'
                                      ? batch.dispatched_at
                                      : batch.expires_on,
                                  )}
                                </td>
                                {view === 'expiry' && (
                                  <td
                                    className="inventory-nowrap"
                                    data-expired={days !== null && days < 0}
                                  >
                                    {days === null
                                      ? '—'
                                      : days === 0
                                        ? 'Hari ini'
                                        : days < 0
                                          ? `${days} hari`
                                          : `${days} hari`}
                                  </td>
                                )}
                                <td>
                                  <InventoryBadge tone={state.tone}>{state.label}</InventoryBadge>
                                </td>
                                <td>
                                  {batch.position === 'own' ||
                                  (batch.position === 'incoming' &&
                                    (batch.transit_quantity ?? 0) > 0) ? (
                                    <div className="product-row-actions">
                                      <button
                                        type="button"
                                        className="inventory-more"
                                        popoverTarget={'batch-actions-' + batch.id}
                                        disabled={busy}
                                        aria-label={`Aksi batch ${batch.lot_code}`}
                                        title="Aksi batch"
                                        onClick={(event) => {
                                          const bounds =
                                            event.currentTarget.getBoundingClientRect();
                                          const popover = document.getElementById(
                                            'batch-actions-' + batch.id,
                                          );
                                          if (popover) {
                                            popover.style.top =
                                              Math.max(
                                                8,
                                                Math.min(bounds.bottom + 4, window.innerHeight - 104),
                                              ) + 'px';
                                            popover.style.left =
                                              Math.max(8, bounds.right - 176) + 'px';
                                          }
                                        }}
                                      >
                                        <MoreHorizontal size={18} />
                                      </button>
                                      <div
                                        id={'batch-actions-' + batch.id}
                                        className="product-actions-popover"
                                        popover="auto"
                                      >
                                        {batch.position === 'incoming' &&
                                          (batch.transit_quantity ?? 0) > 0 && (
                                            <button
                                              type="button"
                                              disabled={busy}
                                              onClick={(event) => {
                                                event.currentTarget
                                                  .closest<HTMLElement>('[popover]')
                                                  ?.hidePopover();
                                                openReceive(batch);
                                              }}
                                            >
                                              <PackageCheck
                                                size={16}
                                                aria-hidden="true"
                                              />
                                              Catat penerimaan
                                            </button>
                                          )}
                                        <button
                                          type="button"
                                          onClick={(event) => {
                                            event.currentTarget
                                              .closest<HTMLElement>('[popover]')
                                              ?.hidePopover();
                                            openDetail(batch);
                                          }}
                                        >
                                          <Eye
                                            size={16}
                                            aria-hidden="true"
                                          />
                                          Lihat detail
                                        </button>
                                        {batch.position === 'own' && (
                                          <button
                                            type="button"
                                            className="is-danger"
                                            disabled={busy}
                                            aria-label={`Hapus batch ${batch.lot_code}`}
                                            onClick={(event) => {
                                              event.currentTarget
                                                .closest<HTMLElement>('[popover]')
                                                ?.hidePopover();
                                              void removeBatch(batch);
                                            }}
                                          >
                                            <Trash2
                                              size={16}
                                              aria-hidden="true"
                                            />
                                            Hapus
                                          </button>
                                        )}
                                      </div>
                                    </div>
                                  ) : (
                                    <button
                                      type="button"
                                      className="inventory-more"
                                      aria-label={`Lihat detail batch ${batch.lot_code}`}
                                      title="Lihat detail batch"
                                      onClick={() => openDetail(batch)}
                                    >
                                      <MoreHorizontal size={18} />
                                    </button>
                                  )}
                                </td>
                              </tr>
                            );
                          })}
                        </tbody>
                      </table>
                    )}
                  </div>
                  <InventoryPager
                    page={currentPage}
                    total={relevantRows.length}
                    onChange={setPage}
                  />
                </>
              ) : (
                <InventoryEmpty>
                  {search || category || status || kind || from || until
                    ? 'Tidak ada data yang cocok dengan pencarian atau filter.'
                    : view === 'own'
                      ? 'Belum ada stok sendiri. Catat stok awal untuk mulai mengelola persediaan.'
                      : view === 'incoming'
                        ? 'Belum ada produk titipan masuk.'
                        : view === 'outgoing'
                          ? 'Belum ada produk yang dititipkan ke mitra.'
                          : view === 'expiry'
                            ? 'Belum ada batch dengan tanggal kedaluwarsa.'
                            : 'Belum ada mutasi stok.'}
                </InventoryEmpty>
              )}
              {view === 'movements' && (
                <p className="inventory-table-note">
                  Menampilkan maksimal 200 mutasi terbaru. Tanggal dan waktu mengikuti WIB.
                </p>
              )}
            </BrowseStatus>
          </section>
        )}
      </div>
      <dialog
        ref={modal}
        className="inventory-modal"
        aria-labelledby={modalTitle}
        onClose={() => setModalOpen(false)}
        onCancel={(e) => {
          if (busy) e.preventDefault();
        }}
      >
        <header>
          <span className="inventory-modal-icon">
            <Box
              size={26}
              aria-hidden="true"
            />
          </span>
          <div>
            <h2 id={modalTitle}>Catat Stok Baru</h2>
            <p>Tambahkan persediaan produk milik usaha Anda.</p>
          </div>
          <button
            type="button"
            className="inventory-modal-close"
            disabled={busy}
            aria-label="Tutup form stok baru"
            onClick={() => modal.current?.close()}
          >
            <X size={20} />
          </button>
        </header>
        <form onSubmit={save}>
          {modalOpen && action.feedback}
          {products.isError && (
            <div>
              <Notice error>Daftar produk gagal dimuat.</Notice>
              <button
                type="button"
                className="button outline"
                onClick={() => void products.refetch()}
              >
                Coba lagi
              </button>
            </div>
          )}
          {products.isSuccess && !activeProducts.length && (
            <Notice>
              Belum ada produk aktif.{' '}
              <Link to="/app/produk">Tambahkan produk terlebih dahulu.</Link>
            </Notice>
          )}
          <fieldset
            disabled={busy || products.isPending || products.isError || !activeProducts.length}
          >
            <label>
              Produk <span aria-hidden="true">*</span>
              <select
                name="product_id"
                defaultValue=""
                required
              >
                <option
                  value=""
                  disabled
                >
                  {products.isPending ? 'Memuat produk…' : 'Pilih produk'}
                </option>
                {activeProducts.map((product) => (
                  <option
                    key={product.id}
                    value={product.id}
                  >
                    {product.name} · {product.unit}
                  </option>
                ))}
              </select>
            </label>
            <label>
              Kode batch <span aria-hidden="true">*</span>
              <input
                name="lot_code"
                required
                pattern=".*\S.*"
                maxLength={40}
                placeholder="Contoh: BATCH-001"
              />
            </label>
            <div className="inventory-form-columns">
              <label>
                Jumlah <span aria-hidden="true">*</span>
                <input
                  name="quantity"
                  type="number"
                  min={1}
                  max={1000000}
                  step={1}
                  required
                  placeholder="0"
                />
                <small>Dalam satuan produk yang dipilih.</small>
              </label>
              <label>
                Tanggal kedaluwarsa
                <input
                  name="expires_on"
                  type="date"
                  min={today}
                />
                <small>Opsional</small>
              </label>
            </div>
          </fieldset>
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
              disabled={busy || !activeProducts.length || products.isError}
            >
              {busy ? 'Menyimpan…' : 'Simpan Batch'}
            </button>
          </footer>
        </form>
      </dialog>
      <dialog
        ref={receiveModal}
        className="inventory-modal"
        aria-labelledby={receiveTitle}
        onClose={() => setReceivingBatch(null)}
        onCancel={(e) => {
          if (busy) e.preventDefault();
        }}
      >
        <header>
          <span className="inventory-modal-icon">
            <PackageCheck
              size={26}
              aria-hidden="true"
            />
          </span>
          <div>
            <h2 id={receiveTitle}>Catat Penerimaan Titipan</h2>
            <p>
              {receivingBatch
                ? `${receivingBatch.product_name} · ${receivingBatch.partner_name || 'Mitra'} (${receivingBatch.lot_code})`
                : 'Konfirmasi barang titipan yang sudah tiba di toko.'}
            </p>
          </div>
          <button
            type="button"
            className="inventory-modal-close"
            disabled={busy}
            aria-label="Tutup form penerimaan"
            onClick={() => receiveModal.current?.close()}
          >
            <X size={20} />
          </button>
        </header>
        {receivingBatch && (
          <form
            key={`${receivingBatch.id}-${receivingBatch.version ?? 0}`}
            onSubmit={submitReceive}
          >
            {action.feedback}
            <fieldset disabled={busy}>
              <label>
                Jumlah diterima ({receivingBatch.unit}) <span aria-hidden="true">*</span>
                <input
                  name="quantity"
                  type="number"
                  min={1}
                  max={receivingBatch.transit_quantity ?? 1}
                  step={1}
                  defaultValue={receivingBatch.transit_quantity ?? 1}
                  required
                />
                <small>
                  Dalam perjalanan: {n.format(receivingBatch.transit_quantity ?? 0)}{' '}
                  {receivingBatch.unit}.
                </small>
              </label>
            </fieldset>
            <footer>
              <button
                type="button"
                className="button outline"
                disabled={busy}
                onClick={() => receiveModal.current?.close()}
              >
                Batal
              </button>
              <button
                type="submit"
                className="button primary"
                disabled={busy}
              >
                {busy ? 'Menyimpan…' : 'Konfirmasi Diterima'}
              </button>
            </footer>
          </form>
        )}
      </dialog>
      {confirmDialog}
    </>
  );
}
