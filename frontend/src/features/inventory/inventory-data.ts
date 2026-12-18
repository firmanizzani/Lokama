export type StockPosition = 'own' | 'incoming' | 'outgoing';
export type InventoryView = StockPosition | 'movements' | 'expiry' | 'reconciliation';
export type StockBatch = {
  id: string;
  batch_id?: string;
  product_id: string;
  product_name: string;
  unit: string;
  category?: string;
  image_id?: string | null;
  partner_name?: string;
  lot_code: string;
  available_quantity: number;
  expires_on?: string | null;
  created_at?: string;
  dispatched_at?: string;
  transit_quantity?: number;
  version?: number;
  status?: string;
};
export type Inventory = Record<StockPosition, StockBatch[]>;
export type PositionedBatch = StockBatch & { position: StockPosition };
export type Movement = {
  id: string;
  batch_id: string;
  shipment_id?: string | null;
  owner_id?: string;
  holder_id?: string;
  product_name: string;
  lot_code: string;
  unit: string;
  source_kind: string;
  bucket: string;
  quantity_delta: number;
  occurred_at: string;
};
export const quantityFormat = new Intl.NumberFormat('id-ID');
const dateFormat = new Intl.DateTimeFormat('id-ID', {
  day: 'numeric',
  month: 'short',
  year: 'numeric',
  timeZone: 'Asia/Jakarta',
});
export function displayDate(value?: string | null) {
  return value
    ? dateFormat.format(new Date(value.length === 10 ? `${value}T00:00:00+07:00` : value))
    : '—';
}
export function businessDate(now = new Date()) {
  const parts = new Intl.DateTimeFormat('en-CA', {
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
    timeZone: 'Asia/Jakarta',
  }).formatToParts(now);
  return ['year', 'month', 'day']
    .map((type) => parts.find((p) => p.type === type)?.value)
    .join('-');
}
export function expiryDays(value: string | null | undefined, today: string) {
  return value
    ? Math.round(
        (Date.parse(value.slice(0, 10) + 'T00:00:00Z') - Date.parse(today + 'T00:00:00Z')) /
          86400000,
      )
    : null;
}
export function batchStatus(batch: StockBatch, today: string) {
  const days = expiryDays(batch.expires_on, today);
  if (batch.available_quantity > 0 && days !== null && days < 0)
    return { key: 'expired', label: 'Kedaluwarsa', tone: 'red' };
  if (batch.available_quantity > 0 && days !== null && days <= 14)
    return { key: 'soon', label: 'Segera kedaluwarsa', tone: 'amber' };
  if ((batch.transit_quantity ?? 0) > 0)
    return { key: 'transit', label: 'Dalam perjalanan', tone: 'blue' };
  if (batch.available_quantity <= 0) return { key: 'empty', label: 'Stok habis', tone: 'neutral' };
  return { key: 'available', label: 'Tersedia', tone: 'green' };
}
export function allBatches(data?: Inventory): PositionedBatch[] {
  return (['own', 'incoming', 'outgoing'] as const).flatMap((position) =>
    (data?.[position] ?? []).map((batch) => ({ ...batch, position })),
  );
}
export const movementLabels: Record<string, string> = {
  opening: 'Stok awal',
  dispatch: 'Pengiriman',
  receipt: 'Penerimaan',
  sale: 'Penjualan kasir',
  return: 'Retur',
  adjustment: 'Penyesuaian stok',
  correction: 'Koreksi penjualan',
  hold: 'Stok ditahan',
  damaged: 'Stok rusak',
};
export function searchBatch(batch: StockBatch, search: string) {
  return `${batch.product_name} ${batch.lot_code} ${batch.partner_name ?? ''}`
    .toLocaleLowerCase('id-ID')
    .includes(search.trim().toLocaleLowerCase('id-ID'));
}
