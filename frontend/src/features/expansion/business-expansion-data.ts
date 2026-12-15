export type ExpansionSession = { token: string; accountID: string };
export type ExpansionPlan = {
  id: string;
  revision: number;
  status: 'draft' | 'published' | 'closed';
  review_status?: 'approved' | 'in_review' | 'needs_revision' | 'rejected';
  review_note?: string;
  title: string;
  objective: string;
  public_summary: string;
  funding_need: number;
  budget: { label: string; amount: number }[];
  current_capacity: number;
  target_capacity: number;
  capacity_unit: string;
  assumptions: string;
  risks: string;
  has_report: boolean;
  created_at: string;
  published_at?: string | null;
};
export type ExpansionAccess = {
  id: string;
  status: 'requested' | 'approved' | 'rejected' | 'revoked';
  purpose: string;
  expires_at?: string | null;
  created_at?: string;
};
export type ExpansionThread = {
  id: string;
  plan_id: string;
  title: string;
  status: 'open' | 'closed';
  is_owner: boolean;
  investor_name?: string;
  created_at: string;
  funding_need: number;
  access: ExpansionAccess[];
  outcome?: { outcome: string; note: string } | null;
};
export type ExpansionThreadDetail = ExpansionThread & {
  has_report: boolean;
  messages?: {
    id: string;
    kind: string;
    body: string;
    meeting_at?: string | null;
    created_at: string;
    is_mine: boolean;
    author_name?: string;
  }[];
  outcomes: { id: string; outcome: string; note: string; created_at: string }[];
};
export type ExpansionReport = {
  title: string;
  facts: {
    period_start: string;
    period_end: string;
    own_sales: number;
    consignment_gross: number;
    producer_rights: number;
    sales_count: number;
  };
};
export const planStatus: Record<ExpansionPlan['status'], string> = {
  draft: 'Draf',
  published: 'Terbit',
  closed: 'Nonaktif',
};
export const reviewStatus = {
  approved: 'Disetujui',
  in_review: 'Dalam peninjauan',
  needs_revision: 'Perlu revisi',
  rejected: 'Ditolak',
};
export const outcomeLabels: Record<string, string> = {
  needs_revision: 'Perlu revisi',
  further_review: 'Lanjut kajian',
  closed: 'Selesai',
};

export function currentAccess(entries: ExpansionAccess[]) {
  return [...entries].sort((a, b) => (b.created_at ?? '').localeCompare(a.created_at ?? ''))[0];
}
export function canReadExpansionReport(
  thread: Pick<ExpansionThreadDetail, 'status' | 'has_report' | 'access'>,
  now = Date.now(),
) {
  return (
    thread.status === 'open' &&
    thread.has_report &&
    thread.access.some(
      (entry) =>
        entry.status === 'approved' &&
        Boolean(entry.expires_at) &&
        Date.parse(entry.expires_at!) > now,
    )
  );
}
export function threadState(thread: Pick<ExpansionThread, 'status' | 'access'>) {
  if (thread.status === 'closed') return 'closed';
  return currentAccess(thread.access)?.status === 'requested' ? 'waiting' : 'active';
}
export const threadStateLabels = { waiting: 'Menunggu akses', active: 'Aktif', closed: 'Selesai' };
export function budgetTotal(lines: { amount: number }[]) {
  return lines.reduce((sum, line) => sum + line.amount, 0);
}
export const expansionNumber = new Intl.NumberFormat('id-ID');
const date = new Intl.DateTimeFormat('id-ID', {
  day: 'numeric',
  month: 'short',
  year: 'numeric',
  hour: '2-digit',
  minute: '2-digit',
  timeZone: 'Asia/Jakarta',
});
export const expansionDate = (value?: string | null) =>
  value ? date.format(new Date(value)) + ' WIB' : '—';
