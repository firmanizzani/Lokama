import { Calendar } from 'lucide-react';

const dateFormat = new Intl.DateTimeFormat('id-ID', {
  day: 'numeric',
  month: 'short',
  year: 'numeric',
  timeZone: 'Asia/Jakarta',
});

export function AddedDate({ value, compact = false }: { value?: string; compact?: boolean }) {
  if (!value) return null;
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return null;

  const formatted = dateFormat.format(date);
  if (compact) {
    return (
      <time
        className="browse-added-date is-compact"
        dateTime={value}
        title={`Ditambahkan ${formatted}`}
      >
        <Calendar
          size={12}
          aria-hidden="true"
        />
        <span>{formatted}</span>
      </time>
    );
  }

  return (
    <time
      className="browse-added-date"
      dateTime={value}
    >
      Ditambahkan {formatted}
    </time>
  );
}
