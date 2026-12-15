import { useCallback, useEffect, useId, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { AlertTriangle, X } from 'lucide-react';

export type ConfirmRequest = {
  title: string;
  message: string;
  confirmLabel?: string;
  cancelLabel?: string;
  danger?: boolean;
};

export function ConfirmDialog({
  title,
  message,
  confirmLabel = 'Lanjutkan',
  cancelLabel = 'Batal',
  danger = false,
  onConfirm,
  onCancel,
}: ConfirmRequest & {
  onConfirm: () => void;
  onCancel: () => void;
}) {
  const dialog = useRef<HTMLDialogElement>(null);
  const confirmButton = useRef<HTMLButtonElement>(null);
  const headingID = useId();
  const bodyID = useId();

  useEffect(() => {
    const node = dialog.current;
    if (!node) return;
    const previousFocus =
      document.activeElement instanceof HTMLElement ? document.activeElement : null;
    if (!node.open) node.showModal();
    confirmButton.current?.focus();
    return () => {
      if (node.open) node.close();
      previousFocus?.focus();
    };
  }, []);

  return createPortal(
    <dialog
      ref={dialog}
      className="lokama-confirm-dialog"
      aria-labelledby={headingID}
      aria-describedby={bodyID}
      onCancel={(event) => {
        event.preventDefault();
        onCancel();
      }}
      onClick={(event) => {
        if (event.target === event.currentTarget) onCancel();
      }}
    >
      <div className="lokama-confirm-surface">
        <div className="lokama-confirm-header">
          <div className="lokama-confirm-title-wrap">
            <span
              className={danger ? 'lokama-confirm-icon is-danger' : 'lokama-confirm-icon'}
              aria-hidden="true"
            >
              <AlertTriangle size={18} />
            </span>
            <h2 id={headingID}>{title}</h2>
          </div>
          <button
            type="button"
            className="icon-button lokama-confirm-close"
            aria-label="Tutup dialog"
            onClick={onCancel}
          >
            <X
              size={18}
              aria-hidden="true"
            />
          </button>
        </div>
        <p
          id={bodyID}
          className="lokama-confirm-body"
        >
          {message}
        </p>
        <div className="lokama-confirm-actions">
          <button
            type="button"
            className="button outline"
            onClick={onCancel}
          >
            {cancelLabel}
          </button>
          <button
            ref={confirmButton}
            type="button"
            className={danger ? 'button danger' : 'button primary'}
            onClick={onConfirm}
          >
            {confirmLabel}
          </button>
        </div>
      </div>
    </dialog>,
    document.body,
  );
}

export function useConfirmDialog() {
  const [request, setRequest] = useState<
    (ConfirmRequest & { resolve: (confirmed: boolean) => void }) | null
  >(null);

  const confirm = useCallback(
    (options: ConfirmRequest) =>
      new Promise<boolean>((resolve) => {
        setRequest({ ...options, resolve });
      }),
    [],
  );

  const settle = useCallback((confirmed: boolean) => {
    setRequest((current) => {
      current?.resolve(confirmed);
      return null;
    });
  }, []);

  const dialog = request ? (
    <ConfirmDialog
      title={request.title}
      message={request.message}
      confirmLabel={request.confirmLabel}
      cancelLabel={request.cancelLabel}
      danger={request.danger}
      onCancel={() => settle(false)}
      onConfirm={() => settle(true)}
    />
  ) : null;

  return { confirm, dialog };
}
