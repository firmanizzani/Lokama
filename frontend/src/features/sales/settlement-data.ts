export type SettlementPayment = {
  id: string;
  amount: number;
  method: string;
  reference: string;
  status: 'reported' | 'confirmed' | 'rejected';
  reason?: string;
  has_evidence?: boolean;
  created_at: string;
  decided_at?: string;
};
export type SettlementInvoice = {
  id: string;
  partnership_id: string;
  period_start: string;
  period_end: string;
  due_date: string;
  created_at: string;
  producer_name: string;
  retailer_name: string;
  producer_payment_bank_name?: string;
  producer_payment_account_number?: string;
  producer_payment_account_holder?: string;
  producer_qris_merchant_id?: string;
  is_producer: boolean;
  total_amount: number;
  confirmed_amount: number;
  pending_amount: number;
  payments: SettlementPayment[];
  items?: {
    product_name: string;
    unit: string;
    quantity: number;
    unit_sale_price: number;
    unit_settlement_price: number;
    amount: number;
    adjustments: number;
  }[];
};
export type SettlementPartner = {
  id: string;
  viewer_id: string;
  producer_id: string;
  retailer_name: string;
  product_name: string;
  status: string;
};
export const paymentMethods: Record<string, string> = {
  cash: 'Tunai',
  transfer: 'Transfer',
  qris: 'QRIS',
};
export const paymentLabels = {
  reported: 'Menunggu konfirmasi',
  confirmed: 'Diterima',
  rejected: 'Ditolak',
};
export function invoiceState(invoice: SettlementInvoice) {
  if (invoice.confirmed_amount >= invoice.total_amount) return 'paid';
  if (invoice.pending_amount > 0) return 'pending';
  if (invoice.confirmed_amount > 0) return 'partial';
  return 'unpaid';
}
export const invoiceLabels = {
  paid: 'Lunas',
  pending: 'Menunggu konfirmasi',
  partial: 'Dibayar sebagian',
  unpaid: 'Belum lunas',
};
export const invoiceRemaining = (invoice: SettlementInvoice) =>
  Math.max(0, invoice.total_amount - invoice.confirmed_amount);
export const reportableAmount = (invoice: SettlementInvoice) =>
  Math.max(0, invoiceRemaining(invoice) - invoice.pending_amount);
export const settlementID = (id: string) => id.slice(0, 8).toUpperCase();
export function settlementMonth(value: string) {
  const date = new Date(value);
  const year = new Intl.DateTimeFormat('en', { year: 'numeric', timeZone: 'Asia/Jakarta' }).format(
    date,
  );
  const month = new Intl.DateTimeFormat('en', {
    month: '2-digit',
    timeZone: 'Asia/Jakarta',
  }).format(date);
  return year + '-' + month;
}
export function settlementDate(value?: string) {
  return value
    ? new Date(value.length === 10 ? value + 'T00:00:00+07:00' : value).toLocaleDateString(
        'id-ID',
        { day: 'numeric', month: 'short', year: 'numeric', timeZone: 'Asia/Jakarta' },
      )
    : '—';
}
