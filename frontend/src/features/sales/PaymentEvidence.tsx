import { useState, type FormEvent } from 'react';
import { useQueryClient } from '@tanstack/react-query';
import { api } from '../../shared/lib/api';
import { Notice } from '../../shared/components/Notice';
import type { SettlementPayment as Payment } from './settlement-data';
const errText = (error: unknown) =>
  error instanceof Error ? error.message : 'Permintaan gagal. Coba lagi.';
export function PaymentEvidence({
  payment,
  token,
  isProducer,
}: {
  payment: Payment;
  token: string;
  isProducer: boolean;
}) {
  const [pending, setPending] = useState(false),
    [error, setError] = useState(''),
    [url, setURL] = useState('');
  const query = useQueryClient();
  async function submit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setError('');
    setPending(true);
    try {
      await api('/payments/' + payment.id + '/evidence', {
        method: 'POST',
        token,
        body: new FormData(e.currentTarget),
      });
      await query.invalidateQueries({ queryKey: ['trade'] });
    } catch (err) {
      setError(errText(err));
    } finally {
      setPending(false);
    }
  }
  async function getLink() {
    setError('');
    setPending(true);
    try {
      setURL(
        (await api<{ url: string }>('/payments/' + payment.id + '/evidence', { token })).data.url,
      );
    } catch (err) {
      setError(errText(err));
    } finally {
      setPending(false);
    }
  }
  return (
    <div className="payment-proof">
      {error && <Notice error>{error}</Notice>}
      {payment.has_evidence ? (
        <div className="actions">
          <button
            className="button outline"
            disabled={pending}
            onClick={() => void getLink()}
          >
            Buat tautan bukti
          </button>
          {url && (
            <a
              className="text-link"
              href={url}
              target="_blank"
              rel="noreferrer"
            >
              Buka bukti privat
            </a>
          )}
        </div>
      ) : (
        !isProducer &&
        payment.status === 'reported' && (
          <details>
            <summary>Tambahkan bukti pembayaran</summary>
            <form
              className="form-stack"
              onSubmit={submit}
            >
              <label>
                Bukti JPG, PNG, atau PDF, maks. 1 MB
                <input
                  name="file"
                  type="file"
                  accept="image/png,image/jpeg,application/pdf"
                  required
                />
              </label>
              <button
                className="button outline"
                disabled={pending}
              >
                Unggah bukti
              </button>
            </form>
          </details>
        )
      )}
    </div>
  );
}
