import { CalendarDays } from 'lucide-react';
import { type FormEvent, useState } from 'react';

type ReportRange = '7' | '30' | 'all';
export type ReportPeriod = ReportRange | { start: string; end: string };

export function reportPeriodParams(period: ReportPeriod) {
  return new URLSearchParams(
    typeof period === 'object' ? period : period === '30' ? undefined : { range: period },
  );
}

export function ReportPeriodSelect({
  value,
  onChange,
  label = "Periode laporan",
}: {
  value: ReportPeriod;
  label?: string;
  onChange: (period: ReportPeriod) => void;
}) {
  const dates = typeof value === 'object' ? value : undefined;
  const [open, setOpen] = useState(false);
  const [start, setStart] = useState(dates?.start ?? '');
  const [end, setEnd] = useState(dates?.end ?? '');
  function apply(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!start || !end || end < start) return;
    onChange({ start, end });
    setOpen(false);
  }
  const selected = typeof value === 'object' || open ? 'custom' : value;
  return (
    <div className="dashboard-period-picker">
      <label className="overview-period">
        <CalendarDays
          size={17}
          aria-hidden="true"
        />
        <span className="sr-only">{label}</span>
        <select
          value={selected}
          onChange={(event) => {
            const next = event.target.value;
            if (next === 'custom') setOpen(true);
            else {
              setOpen(false);
              onChange(next as ReportRange);
            }
          }}
        >
          <option value="7">7 hari terakhir</option>
          <option value="30">30 hari terakhir</option>
          <option value="all">Semua</option>
          <option value="custom">Tanggal khusus</option>
        </select>
      </label>
      {dates && !open && (
        <button
          className="text-link"
          type="button"
          onClick={() => setOpen(true)}
        >
          Edit tanggal
        </button>
      )}
      {open && (
        <form
          className="dashboard-period-custom"
          onSubmit={apply}
          aria-label="Tanggal khusus"
        >
          <label>
            Awal periode
            <input
              type="date"
              name="start"
              value={start}
              onChange={(event) => setStart(event.target.value)}
              required
            />
          </label>
          <label>
            Akhir periode
            <input
              type="date"
              name="end"
              value={end}
              min={start || undefined}
              onChange={(event) => setEnd(event.target.value)}
              required
            />
          </label>
          <button
            className="button ghost"
            type="button"
            onClick={() => setOpen(false)}
          >
            Batal
          </button>
          <button
            className="button primary"
            type="submit"
          >
            Terapkan
          </button>
        </form>
      )}
    </div>
  );
}
