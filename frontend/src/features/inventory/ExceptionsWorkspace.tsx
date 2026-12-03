import { WorkspacePageHeading } from '../workspace/WorkspacePageHeading';
import type { FormEvent } from 'react';
import { Link } from 'react-router-dom';
import { Notice } from '../../shared/components/Notice';
import { BrowseStatus } from '../../shared/components/BrowseStatus';
import { usePrivate } from '../../shared/hooks/usePrivate';
import { useTradeAction } from '../../shared/hooks/useTradeAction';

type Stock = {
  incoming: {
    id: string;
    product_name: string;
    lot_code: string;
    unit: string;
    available_quantity: number;
  }[];
};
type Exception = {
  id: string;
  product_name: string;
  unit?: string;
  lot_code?: string;
  quantity?: number;
  kind?: string;
  status: string;
  version: number;
  reason: string;
  is_retailer: boolean;
  shipment_id?: string;
  expected_quantity?: number;
  actual_quantity?: number;
  created_at: string;
};
export type ExceptionSection = 'returns' | 'reconciliation' | 'corrections';
const routes = {
  returns: '/returns',
  reconciliation: '/reconciliations',
  corrections: '/sale-corrections',
};
const titles = {
  returns: 'Retur konsinyasi',
  reconciliation: 'Rekonsiliasi stok',
  corrections: 'Koreksi penjualan',
};
const states: Record<string, string> = {
  requested: 'Diajukan',
  pending: 'Menunggu persetujuan',
  approved: 'Disetujui',
  rejected: 'Ditolak',
  dispatched: 'Dikirim kembali',
  received: 'Diterima produsen',
  posted: 'Sudah diposting',
  unsold: 'Tidak terjual',
  expired: 'Kedaluwarsa',
  damaged: 'Rusak',
};

function choices(section: ExceptionSection, item: Exception): [string, string][] {
  if (section === 'returns') {
    if (item.status === 'requested' && !item.is_retailer)
      return [
        ['approve', 'Setujui retur'],
        ['reject', 'Tolak retur'],
      ];
    if (item.status === 'approved' && item.is_retailer)
      return [['dispatch', 'Konfirmasi kirim balik']];
    if (item.status === 'dispatched' && !item.is_retailer)
      return [['receive', 'Konfirmasi barang diterima']];
    return [];
  }
  if (item.status === 'pending' && !item.is_retailer)
    return [
      ['approve', 'Setujui'],
      ['reject', 'Tolak'],
    ];
  if (item.status === 'approved' && item.is_retailer)
    return [['post', section === 'corrections' ? 'Posting koreksi' : 'Posting selisih']];
  if (section === 'reconciliation' && item.status === 'approved' && !item.is_retailer)
    return [['reject', 'Tolak untuk hitung ulang']];
  return [];
}

export function ExceptionsWorkspace({
  section,
  token,
  accountID,
}: {
  section: ExceptionSection;
  token: string;
  accountID: string;
}) {
  const path = routes[section],
    returning = section === 'returns';
  const list = usePrivate<Exception[]>(path, token, accountID);
  const stock = usePrivate<Stock>(
    '/inventory/balances',
    token,
    accountID,
    section !== 'corrections',
  );
  const action = useTradeAction(token);
  async function submit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const form = e.currentTarget,
      fields = new FormData(form);
    const core = {
      shipment_id: fields.get('shipment_id'),
      reason: String(fields.get('reason') || '').trim(),
    };
    const payload = returning
      ? { ...core, quantity: Number(fields.get('count')), kind: fields.get('kind') }
      : { ...core, actual_quantity: Number(fields.get('count')) };
    if (
      await action.send(
        path,
        payload,
        returning
          ? 'Stok retur ditahan sambil menunggu persetujuan.'
          : 'Hasil hitung fisik dikirim ke produsen.',
      )
    )
      form.reset();
  }
  return (
    <>
      <div className="page-intro compact">
        <WorkspacePageHeading>
          <h1>{titles[section]}</h1>
          <p>
            {returning
              ? 'Barang retur ditahan dari stok jual saat diajukan.'
              : section === 'reconciliation'
                ? 'Catat kekurangan stok fisik dan minta persetujuan produsen.'
                : 'Setiap koreksi mereferensikan transaksi asal. Produsen menyetujui koreksi atas produk titipannya.'}
          </p>
        </WorkspacePageHeading>
      </div>
      {action.feedback}
      {section === 'corrections' ? (
        <Link
          className="text-link"
          to="/app/kasir/riwayat"
        >
          Pilih struk untuk mengajukan koreksi
        </Link>
      ) : (
        <form
          className="editor form-stack"
          onSubmit={submit}
        >
          <h2>{returning ? 'Ajukan retur' : 'Catat hasil hitung fisik'}</h2>
          {stock.isError && <Notice error>{stock.error.message}</Notice>}
          <label>
            Batch titipan
            <select
              name="shipment_id"
              required
              defaultValue=""
            >
              <option value="">Pilih batch</option>
              {stock.data?.incoming
                .filter((x) => x.available_quantity > 0)
                .map((x) => (
                  <option
                    key={x.id}
                    value={x.id}
                  >
                    {x.product_name} · {x.lot_code} · {x.available_quantity} {x.unit}
                  </option>
                ))}
            </select>
          </label>
          <div className="form-grid">
            <label>
              {returning ? 'Jumlah retur' : 'Jumlah fisik siap jual'}
              <input
                name="count"
                type="number"
                min={returning ? 1 : 0}
                required
              />
            </label>
            {returning && (
              <label>
                Jenis
                <select name="kind">
                  <option value="unsold">Tidak terjual</option>
                  <option value="damaged">Rusak</option>
                  <option value="expired">Kedaluwarsa</option>
                </select>
              </label>
            )}
          </div>
          <label>
            Alasan
            <textarea
              name="reason"
              required
              minLength={3}
              maxLength={500}
              rows={2}
            />
          </label>
          <button
            className="button primary"
            disabled={Boolean(action.pending)}
          >
            Kirim pengajuan
          </button>
        </form>
      )}
      <BrowseStatus
        error={list.error}
        loading={list.isPending}
        empty={list.data?.length === 0}
        retry={() => void list.refetch()}
      >
        <div className="trade-stack">
          {list.data?.map((item) => (
            <article
              className="editor"
              key={item.id}
            >
              <h2>
                {item.product_name} · {states[item.status]}
              </h2>
              {item.kind && (
                <p>
                  {item.lot_code} · {item.quantity} unit · {states[item.kind]}
                </p>
              )}
              {section === 'reconciliation' && (
                <p>
                  {item.lot_code} · Sistem {item.expected_quantity} · Fisik {item.actual_quantity}
                </p>
              )}
              {section === 'corrections' && (
                <p>
                  {item.quantity} {item.unit}
                </p>
              )}
              <p>
                {item.reason} · {new Date(item.created_at).toLocaleString('id-ID')}
              </p>
              <div className="actions">
                {choices(section, item).map(([command, caption]) => (
                  <button
                    className="button outline"
                    key={command}
                    disabled={Boolean(action.pending)}
                    onClick={() => {
                      if (window.confirm(caption + '?'))
                        void action.send(
                          path + '/' + item.id + '/' + command,
                          { expected_version: item.version },
                          'Status berhasil diperbarui.',
                        );
                    }}
                  >
                    {caption}
                  </button>
                ))}
              </div>
            </article>
          ))}
        </div>
      </BrowseStatus>
    </>
  );
}

export function CorrectionForm({
  token,
  saleID,
  allocations,
}: {
  token: string;
  saleID: string;
  allocations: { id?: string; product_name: string; quantity: number }[];
}) {
  const action = useTradeAction(token);
  async function submit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const form = e.currentTarget,
      fields = new FormData(form);
    if (
      await action.send(
        '/sales/' + saleID + '/corrections',
        {
          allocation_id: fields.get('allocation_id'),
          quantity: Number(fields.get('quantity')),
          condition: fields.get('condition'),
          reason: fields.get('reason'),
        },
        'Koreksi dicatat. Lanjutkan dari daftar koreksi penjualan.',
      )
    )
      form.reset();
  }
  return (
    <form
      className="editor no-print form-stack"
      onSubmit={submit}
    >
      <h2>Ajukan koreksi</h2>
      {action.feedback}
      <label>
        Produk pada struk
        <select
          name="allocation_id"
          required
          defaultValue=""
        >
          <option value="">Pilih baris penjualan</option>
          {allocations
            .filter((a) => a.id)
            .map((a) => (
              <option
                key={a.id}
                value={a.id}
              >
                {a.product_name} · {a.quantity} unit
              </option>
            ))}
        </select>
      </label>
      <div className="form-grid">
        <label>
          Jumlah
          <input
            name="quantity"
            type="number"
            min={1}
            required
          />
        </label>
        <label>
          Kondisi barang
          <select name="condition">
            <option value="sellable">Layak dijual</option>
            <option value="damaged">Rusak atau karantina</option>
          </select>
        </label>
      </div>
      <label>
        Alasan
        <textarea
          name="reason"
          required
          minLength={3}
          maxLength={500}
          rows={2}
        />
      </label>
      <button
        className="button primary"
        disabled={Boolean(action.pending)}
      >
        Ajukan koreksi
      </button>
      <Link
        className="text-link"
        to="/app/kasir/koreksi"
      >
        Buka daftar koreksi
      </Link>
    </form>
  );
}
