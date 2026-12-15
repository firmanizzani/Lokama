import { useRef, useState } from 'react';
import { useQueryClient } from '@tanstack/react-query';
import { api } from '../lib/api';
import { Notice } from '../components/Notice';

const message = (err: unknown) =>
  err instanceof Error ? err.message : 'Permintaan gagal. Coba lagi.';

export function useTradeAction(token: string) {
  const query = useQueryClient();
  const [pending, setPending] = useState('');
  const [error, setError] = useState('');
  const [status, setStatus] = useState('');
  const keys = useRef(new Map<string, string>());
  async function send(path: string, body: unknown, notice: string) {
    if (pending) return false;
    const identity = path + JSON.stringify(body);
    const key = keys.current.get(identity) || crypto.randomUUID();
    keys.current.set(identity, key);
    setPending(path);
    setError('');
    setStatus('');
    try {
      await api(path, { method: 'POST', body, token, key });
      keys.current.delete(identity);
      await Promise.all([
        query.invalidateQueries({ queryKey: ['trade'] }),
        query.invalidateQueries({ queryKey: ['discovery'] }),
      ]);
      setStatus(notice);
      return true;
    } catch (err) {
      setError(message(err));
      return false;
    } finally {
      setPending('');
    }
  }
  function clear() {
    setError('');
    setStatus('');
  }
  return {
    pending,
    error,
    status,
    clear,
    feedback: (
      <>
        {error && (
          <Notice
            error
            onClose={() => setError('')}
          >
            {error}
          </Notice>
        )}
        {status && <Notice onClose={() => setStatus('')}>{status}</Notice>}
      </>
    ),
    send,
  };
}
