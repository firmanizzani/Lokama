import { useEffect, useId, useRef, useState, type ReactNode } from 'react';
import { Plus, Search, X } from 'lucide-react';
import { createPortal } from 'react-dom';
import { OperationsStatus } from '../workspace/OperationsSummary';
import './consignment.css';

export function ConsignmentTable({
  title,
  columns,
  rows,
  onSelect,
  selectedID,
  statusPosition = columns.length,
  action,
}: {
  title: string;
  columns: string[];
  rows: { id: string; search: string; status: string; statusLabel: string; cells: ReactNode[] }[];
  onSelect: (id: string) => void;
  selectedID?: string;
  statusPosition?: number;
  action?: ReactNode;
}) {
  const [query, setQuery] = useState('');
  const [status, setStatus] = useState('');
  const visible = rows.filter(
    (row) =>
      row.search.toLocaleLowerCase('id-ID').includes(query.trim().toLocaleLowerCase('id-ID')) &&
      (!status || row.status === status),
  );
  const statuses = [...new Map(rows.map((row) => [row.status, row.statusLabel])).entries()];
  return (
    <section className="operations-panel consignment-table-panel">
      <header className="consignment-toolbar">
        <h2>{title}</h2>
        <label className="consignment-search">
          <Search
            size={17}
            aria-hidden="true"
          />
          <input
            value={query}
            onChange={(event) => setQuery(event.target.value)}
            placeholder="Cari produk, mitra, atau batch…"
            aria-label={'Cari ' + title.toLowerCase()}
          />
        </label>
        <select
          value={status}
          onChange={(event) => setStatus(event.target.value)}
          aria-label="Filter status"
        >
          <option value="">Semua status</option>
          {statuses.map(([value, caption]) => (
            <option
              key={value}
              value={value}
            >
              {caption}
            </option>
          ))}
        </select>
        {action}
      </header>
      <div className="workspace-table-frame">
        <table className="workspace-table">
          <thead>
            <tr>
              {columns.slice(0, statusPosition).map((column) => (
                <th
                  key={column}
                  className={
                    ['Dikirim', 'Diterima', 'Jumlah'].includes(column)
                      ? 'consignment-numeric-heading'
                      : undefined
                  }
                >
                  {column}
                </th>
              ))}
              <th>Status</th>
              {columns.slice(statusPosition).map((column) => (
                <th key={column}>{column}</th>
              ))}
              <th className="consignment-action-cell">Aksi</th>
            </tr>
          </thead>
          <tbody>
            {visible.map((row) => (
              <tr
                key={row.id}
                data-selected={selectedID === row.id}
              >
                {row.cells.slice(0, statusPosition).map((cell, index) => (
                  <td key={columns[index]}>{cell}</td>
                ))}
                <td>
                  <ConsignmentStatus status={row.status}>{row.statusLabel}</ConsignmentStatus>
                </td>
                {row.cells.slice(statusPosition).map((cell, index) => (
                  <td key={columns[index + statusPosition]}>{cell}</td>
                ))}
                <td className="consignment-action-cell">
                  <button
                    className="button outline operations-row-button"
                    type="button"
                    aria-pressed={selectedID === row.id}
                    aria-haspopup="dialog"
                    aria-label={'Lihat detail ' + row.search.split(' ').slice(0, 5).join(' ')}
                    onClick={(event) => {
                      event.currentTarget.focus();
                      onSelect(row.id);
                    }}
                  >
                    Detail
                  </button>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      {visible.length === 0 && (
        <p
          className="consignment-empty"
          role="status"
        >
          {rows.length
            ? 'Tidak ada data yang cocok dengan pencarian atau filter.'
            : 'Belum ada catatan.'}
        </p>
      )}
      <p className="consignment-record-count">
        Menampilkan {visible.length} dari {rows.length} catatan
      </p>
    </section>
  );
}

export function ConsignmentStatus({ status, children }: { status: string; children: ReactNode }) {
  const tone = ['received', 'accepted', 'approved'].includes(status)
    ? 'green'
    : ['in_transit', 'requested', 'pending', 'dispatched'].includes(status)
      ? 'orange'
      : ['alternative', 'partially_received'].includes(status)
        ? 'purple'
        : 'neutral';
  return <OperationsStatus tone={tone}>{children}</OperationsStatus>;
}

export function ConsignmentDetail({
  title,
  onClose,
  children,
  busy = false,
}: {
  title: string;
  onClose: () => void;
  children: ReactNode;
  busy?: boolean;
}) {
  return (
    <ConsignmentDialog
      title={title}
      drawer
      busy={busy}
      onClose={onClose}
    >
      {children}
    </ConsignmentDialog>
  );
}

export function ConsignmentDialog({
  title,
  drawer = false,
  busy = false,
  className = '',
  onClose,
  children,
}: {
  title: string;
  drawer?: boolean;
  busy?: boolean;
  className?: string;
  onClose: () => void;
  children: ReactNode;
}) {
  const dialog = useRef<HTMLDialogElement>(null);
  const heading = useId();
  useEffect(() => {
    dialog.current?.showModal();
  }, []);
  return createPortal(
    <dialog
      ref={dialog}
      className={
        'consignment-dialog' +
        (drawer ? ' consignment-drawer' : '') +
        (className ? ' ' + className : '')
      }
      aria-labelledby={heading}
      onClose={onClose}
      onCancel={(event) => {
        if (busy) event.preventDefault();
      }}
      onClick={(event) => {
        if (!busy && event.target === event.currentTarget) dialog.current?.close();
      }}
    >
      <div className="consignment-dialog-surface">
        <header>
          <h2 id={heading}>{title}</h2>
          <button
            type="button"
            className="icon-button"
            disabled={busy}
            aria-label={'Tutup ' + title.toLowerCase()}
            onClick={() => dialog.current?.close()}
          >
            <X size={18} />
          </button>
        </header>
        <div className="consignment-dialog-body">{children}</div>
      </div>
    </dialog>,
    document.body,
  );
}

export function ConsignmentForm({
  title,
  busy,
  feedback,
  anchor,
  children,
}: {
  title: string;
  busy: boolean;
  feedback: ReactNode;
  anchor?: string;
  children: ReactNode;
}) {
  const [open, setOpen] = useState(false);
  useEffect(() => {
    const check = () => {
      if (anchor && location.hash === '#' + anchor) setOpen(true);
    };
    check();
    window.addEventListener('hashchange', check);
    return () => window.removeEventListener('hashchange', check);
  }, [anchor]);
  return (
    <>
      <button
        type="button"
        className="button primary consignment-create-button"
        aria-haspopup="dialog"
        onClick={(event) => {
          event.currentTarget.focus();
          setOpen(true);
        }}
      >
        <Plus
          size={17}
          aria-hidden="true"
        />
        {title}
      </button>
      {open && (
        <ConsignmentDialog
          title={title}
          busy={busy}
          onClose={() => setOpen(false)}
        >
          {feedback}
          <div className="consignment-modal-form">{children}</div>
        </ConsignmentDialog>
      )}
    </>
  );
}
