const jakartaDayFormatter = new Intl.DateTimeFormat('en-CA', {
  timeZone: 'Asia/Jakarta',
  year: 'numeric',
  month: '2-digit',
  day: '2-digit',
});

const jakartaDateLabelFormatter = new Intl.DateTimeFormat('id-ID', {
  timeZone: 'Asia/Jakarta',
  day: 'numeric',
  month: 'short',
  year: 'numeric',
});

export function chatDateKey(iso: string): string {
  const parsed = new Date(iso);
  if (Number.isNaN(parsed.getTime())) return '';
  return jakartaDayFormatter.format(parsed);
}

export function chatDateLabel(iso: string): string {
  const parsed = new Date(iso);
  if (Number.isNaN(parsed.getTime())) return '';
  const key = jakartaDayFormatter.format(parsed);
  const now = new Date();
  if (key === jakartaDayFormatter.format(now)) return 'Hari ini';
  const yesterday = new Date(now.getTime() - 86_400_000);
  if (key === jakartaDayFormatter.format(yesterday)) return 'Kemarin';
  return jakartaDateLabelFormatter.format(parsed);
}
