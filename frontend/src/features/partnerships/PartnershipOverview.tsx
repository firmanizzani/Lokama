import { Clock3, FileText, Handshake, Users } from 'lucide-react';

export function PartnershipOverview({
  active,
  negotiating,
  pending,
  total,
  onChoose,
}: {
  active?: number;
  negotiating?: number;
  pending?: number;
  total?: number;
  onChoose: (view: 'partners' | 'applications', status?: string) => void;
}) {
  const metrics = [
    {
      label: 'Mitra Aktif',
      value: active,
      hint: 'Kerja sama berjalan',
      icon: Handshake,
      tone: 'purple',
      view: 'partners',
      status: 'active',
    },
    {
      label: 'Menunggu Kesepakatan',
      value: negotiating,
      hint: 'Perlu persetujuan',
      icon: FileText,
      tone: 'blue',
      view: 'partners',
      status: 'negotiating',
    },
    {
      label: 'Pengajuan Menunggu',
      value: pending,
      hint: 'Menunggu tanggapan',
      icon: Clock3,
      tone: 'orange',
      view: 'applications',
      status: 'pending',
    },
    {
      label: 'Total Pengajuan',
      value: total,
      hint: 'Riwayat pengajuan',
      icon: Users,
      tone: 'purple',
      view: 'applications',
    },
  ] as const;
  return (
    <div
      className="partnership-overview"
      aria-label="Ringkasan kemitraan"
    >
      {metrics.map(({ label, value, hint, icon: Icon, tone, view, ...metric }) => (
        <button
          key={label}
          type="button"
          className="partnership-metric"
          data-tone={tone}
          onClick={() => onChoose(view, 'status' in metric ? metric.status : undefined)}
        >
          <span className="partnership-metric-icon">
            <Icon
              size={24}
              strokeWidth={1.7}
              aria-hidden="true"
            />
          </span>
          <span className="partnership-metric-copy">
            <span>{label}</span>
            <strong>{value ?? '—'}</strong>
            <small>{hint}</small>
          </span>
        </button>
      ))}
    </div>
  );
}
