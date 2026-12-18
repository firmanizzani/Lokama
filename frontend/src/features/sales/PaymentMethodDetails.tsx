import { useEffect, useMemo, useState } from 'react';
import type { QueryClient } from '@tanstack/react-query';
import {
  Banknote,
  Check,
  Copy,
  Landmark,
  Maximize2,
  Minimize2,
  Pencil,
  QrCode,
} from 'lucide-react';
import { api, money, type OwnedBusiness } from '../../shared/lib/api';
import './payment-method.css';

export type PaymentMethodCode = 'cash' | 'transfer' | 'qris';

export type BusinessPaymentAccountInput = {
  payment_bank_name: string;
  payment_account_number: string;
  payment_account_holder: string;
  qris_merchant_id: string;
};

type BankProfile = {
  bank: string;
  accountNumber: string;
  accountHolder: string;
  qrisMerchantId: string;
};

export const PAYMENT_BANKS = ['BCA', 'BRI', 'Mandiri', 'BNI', 'BSI', 'SeaBank', 'Jago'] as const;

const METHOD_OPTIONS: ReadonlyArray<{
  code: PaymentMethodCode;
  label: string;
  icon: typeof Banknote;
}> = [
  { code: 'cash', label: 'Tunai', icon: Banknote },
  { code: 'transfer', label: 'Transfer', icon: Landmark },
  { code: 'qris', label: 'QRIS', icon: QrCode },
];

export async function saveBusinessPaymentAccount(
  token: string,
  userID: string,
  queryClient: QueryClient,
  input: BusinessPaymentAccountInput,
): Promise<OwnedBusiness> {
  const response = await api<OwnedBusiness>('/businesses/me/payment-account', {
    method: 'PATCH',
    token,
    body: {
      payment_bank_name: input.payment_bank_name.trim(),
      payment_account_number: formatAccountDigits(input.payment_account_number.trim()),
      payment_account_holder: input.payment_account_holder.trim(),
      qris_merchant_id: input.qris_merchant_id.trim(),
    },
  });
  await Promise.all([
    queryClient.invalidateQueries({ queryKey: ['account', userID] }),
    queryClient.invalidateQueries({ queryKey: ['trade', userID] }),
  ]);
  return response.data;
}

function hashSeed(input: string): number {
  let hash = 2166136261;
  for (let i = 0; i < input.length; i += 1) {
    hash ^= input.charCodeAt(i);
    hash = Math.imul(hash, 16777619);
  }
  return hash >>> 0;
}

export function formatAccountDigits(digits: string): string {
  const clean = digits.replace(/\s+/g, '');
  if (/^\d{8,16}$/.test(clean)) {
    return clean.replace(/(\d{4})(?=\d)/g, '$1 ').trim();
  }
  return digits.trim();
}

function defaultBankProfile(seedKey: string, fallbackHolder: string): BankProfile {
  const seed = hashSeed(seedKey || 'lokama');
  const defaultBanks = ['BCA', 'BRI', 'Mandiri', 'BNI', 'BSI'] as const;
  const bank = defaultBanks[seed % defaultBanks.length];
  const prefix =
    bank === 'BCA'
      ? '5420'
      : bank === 'BRI'
        ? '0341'
        : bank === 'Mandiri'
          ? '1370'
          : bank === 'BNI'
            ? '0892'
            : '7145';
  const tailNum = String(100000 + ((seed >>> 4) % 899999)).padStart(6, '0');
  const midNum = bank === 'Mandiri' || bank === 'BRI' ? String(100 + ((seed >>> 11) % 899)) : '';
  return {
    bank,
    accountNumber: formatAccountDigits(prefix + midNum + tailNum),
    accountHolder: fallbackHolder || 'Pemilik Usaha Lokama',
    qrisMerchantId: '',
  };
}

function buildQrModules(seedText: string): number[] {
  const size = 25;
  const grid = Array<number>(size * size).fill(0);
  const setCell = (r: number, c: number, val: number) => {
    if (r >= 0 && r < size && c >= 0 && c < size) grid[r * size + c] = val;
  };
  const drawFinder = (top: number, left: number) => {
    for (let dr = -1; dr <= 7; dr += 1) {
      for (let dc = -1; dc <= 7; dc += 1) {
        const r = top + dr;
        const c = left + dc;
        if (r < 0 || r >= size || c < 0 || c >= size) continue;
        if (dr === -1 || dr === 7 || dc === -1 || dc === 7) {
          setCell(r, c, 0);
        } else if (
          dr === 0 ||
          dr === 6 ||
          dc === 0 ||
          dc === 6 ||
          (dr >= 2 && dr <= 4 && dc >= 2 && dc <= 4)
        ) {
          setCell(r, c, 1);
        } else {
          setCell(r, c, 0);
        }
      }
    }
  };

  const reserved = new Set<number>();
  const reserveBox = (top: number, left: number, h: number, w: number) => {
    for (let r = Math.max(0, top); r < Math.min(size, top + h); r += 1) {
      for (let c = Math.max(0, left); c < Math.min(size, left + w); c += 1) {
        reserved.add(r * size + c);
      }
    }
  };

  drawFinder(0, 0);
  drawFinder(0, size - 7);
  drawFinder(size - 7, 0);
  reserveBox(0, 0, 8, 8);
  reserveBox(0, size - 8, 8, 8);
  reserveBox(size - 8, 0, 8, 8);

  for (let dr = -2; dr <= 2; dr += 1) {
    for (let dc = -2; dc <= 2; dc += 1) {
      const r = 18 + dr;
      const c = 18 + dc;
      const on = Math.abs(dr) === 2 || Math.abs(dc) === 2 || (dr === 0 && dc === 0);
      setCell(r, c, on ? 1 : 0);
      reserved.add(r * size + c);
    }
  }

  for (let i = 8; i < size - 8; i += 1) {
    const bit = i % 2 === 0 ? 1 : 0;
    setCell(6, i, bit);
    setCell(i, 6, bit);
    reserved.add(6 * size + i);
    reserved.add(i * size + 6);
  }

  let state = hashSeed(seedText) || 0x9e3779b9;
  for (let idx = 0; idx < size * size; idx += 1) {
    if (reserved.has(idx)) continue;
    state ^= state << 13;
    state ^= state >>> 17;
    state ^= state << 5;
    grid[idx] = (state >>> 0) % 100 < 52 ? 1 : 0;
  }

  return grid;
}

function QrisMatrix({ seedText, zoomed }: { seedText: string; zoomed: boolean }) {
  const modules = useMemo(() => buildQrModules(seedText), [seedText]);
  const size = 25;
  const cells: string[] = [];
  for (let r = 0; r < size; r += 1) {
    for (let c = 0; c < size; c += 1) {
      if (modules[r * size + c] === 1) {
        cells.push(`M${c + 2} ${r + 2}h1v1h-1z`);
      }
    }
  }
  return (
    <svg
      className={zoomed ? 'pay-qris-svg zoomed' : 'pay-qris-svg'}
      viewBox="0 0 29 29"
      shapeRendering="crispEdges"
      role="img"
      aria-label="Kode QRIS pembayaran"
    >
      <rect
        width="29"
        height="29"
        fill="#ffffff"
      />
      <path
        d={cells.join('')}
        fill="#1a113b"
      />
    </svg>
  );
}

export function PaymentMethodPills({
  value,
  onChange,
  disabled = false,
  name,
  label = 'Metode pembayaran',
}: {
  value: string;
  onChange: (value: PaymentMethodCode) => void;
  disabled?: boolean;
  name?: string;
  label?: string;
}) {
  return (
    <div className="pay-method-field">
      <span className="pay-method-field-label">{label}</span>
      {name && (
        <input
          type="hidden"
          name={name}
          value={value}
        />
      )}
      <div
        className="pay-method-pills"
        role="group"
        aria-label={label}
      >
        {METHOD_OPTIONS.map((option) => {
          const Icon = option.icon;
          const active = value === option.code;
          return (
            <button
              key={option.code}
              type="button"
              className="pay-method-pill"
              aria-pressed={active}
              disabled={disabled}
              onClick={() => onChange(option.code)}
            >
              <Icon
                size={15}
                aria-hidden="true"
              />
              <span>{option.label}</span>
            </button>
          );
        })}
      </div>
    </div>
  );
}

export function PaymentChannelPanel({
  method,
  amount,
  merchantName,
  merchantCity,
  accountHolder,
  storageKey,
  savedAccount,
  onSaveAccount,
  recipientRole = 'toko',
  compact = false,
  allowQrZoom = false,
}: {
  method: string;
  amount: number;
  merchantName: string;
  merchantCity?: string;
  accountHolder?: string;
  storageKey: string;
  savedAccount?: {
    bankName?: string;
    accountNumber?: string;
    accountHolder?: string;
    qrisMerchantId?: string;
  };
  onSaveAccount?: (input: BusinessPaymentAccountInput) => Promise<unknown>;
  recipientRole?: 'toko' | 'produsen';
  compact?: boolean;
  allowQrZoom?: boolean;
}) {
  const cleanMerchant = merchantName.trim() || 'Usaha Lokama';
  const hasSavedBank = Boolean(
    savedAccount?.accountNumber?.trim() && savedAccount?.bankName?.trim(),
  );
  const resolvedProfile = useMemo<BankProfile>(() => {
    const fallback = defaultBankProfile(
      storageKey + ':' + cleanMerchant,
      accountHolder?.trim() || cleanMerchant,
    );
    return {
      bank: savedAccount?.bankName?.trim() || fallback.bank,
      accountNumber: savedAccount?.accountNumber?.trim()
        ? formatAccountDigits(savedAccount.accountNumber.trim())
        : fallback.accountNumber,
      accountHolder:
        savedAccount?.accountHolder?.trim() || accountHolder?.trim() || fallback.accountHolder,
      qrisMerchantId: savedAccount?.qrisMerchantId?.trim() || '',
    };
  }, [
    storageKey,
    cleanMerchant,
    accountHolder,
    savedAccount?.bankName,
    savedAccount?.accountNumber,
    savedAccount?.accountHolder,
    savedAccount?.qrisMerchantId,
  ]);

  const [editing, setEditing] = useState(false);
  const [saving, setSaving] = useState(false);
  const [saveError, setSaveError] = useState('');
  const [draftBank, setDraftBank] = useState<BankProfile>(resolvedProfile);
  const [copiedField, setCopiedField] = useState<'account' | 'amount' | null>(null);
  const [zoomed, setZoomed] = useState(false);

  useEffect(() => {
    setDraftBank(resolvedProfile);
    setEditing(false);
    setSaveError('');
  }, [resolvedProfile]);

  const nmid = useMemo(() => {
    if (resolvedProfile.qrisMerchantId) return resolvedProfile.qrisMerchantId;
    const h = hashSeed(cleanMerchant + ':' + storageKey);
    return 'ID1020' + String(10000000 + (h % 89999999));
  }, [resolvedProfile.qrisMerchantId, cleanMerchant, storageKey]);

  if (method !== 'transfer' && method !== 'qris') return null;

  function copyValue(value: string, field: 'account' | 'amount') {
    if (!navigator.clipboard) return;
    void navigator.clipboard.writeText(value).then(() => {
      setCopiedField(field);
      window.setTimeout(() => setCopiedField(null), 1800);
    });
  }

  function openEditor() {
    setDraftBank(resolvedProfile);
    setSaveError('');
    setEditing(true);
  }

  async function submitEditor() {
    if (!onSaveAccount || saving) return;
    const cleanNumber = formatAccountDigits(draftBank.accountNumber.trim());
    const cleanHolder = draftBank.accountHolder.trim();
    if (!cleanNumber || !cleanHolder) return;
    setSaving(true);
    setSaveError('');
    try {
      await onSaveAccount({
        payment_bank_name: draftBank.bank.trim() || 'BCA',
        payment_account_number: cleanNumber,
        payment_account_holder: cleanHolder,
        qris_merchant_id: draftBank.qrisMerchantId.trim(),
      });
      setEditing(false);
    } catch (err) {
      setSaveError(err instanceof Error ? err.message : 'Rekening belum dapat disimpan.');
    } finally {
      setSaving(false);
    }
  }

  if (method === 'transfer') {
    const rawAccount = resolvedProfile.accountNumber.replace(/\s+/g, '');
    return (
      <section
        className={compact ? 'pay-channel-card compact' : 'pay-channel-card'}
        aria-label="Detail rekening transfer"
      >
        <div className="pay-channel-header">
          <div className="pay-channel-title">
            <span className="pay-bank-badge">{resolvedProfile.bank}</span>
            <span>
              {recipientRole === 'produsen'
                ? 'Rekening produsen tujuan setoran'
                : 'Rekening toko tujuan transfer'}
            </span>
          </div>
          {onSaveAccount && !editing ? (
            <button
              type="button"
              className="pay-channel-edit-btn"
              onClick={openEditor}
            >
              <Pencil
                size={12}
                aria-hidden="true"
              />
              <span>Ubah</span>
            </button>
          ) : (
            hasSavedBank && <span className="pay-db-badge">Terverifikasi usaha</span>
          )}
        </div>

        {editing ? (
          <div className="pay-bank-editor">
            <div className="pay-bank-editor-grid">
              <label>
                Bank / E-Wallet
                <select
                  value={draftBank.bank}
                  disabled={saving}
                  onChange={(e) => setDraftBank((prev) => ({ ...prev, bank: e.target.value }))}
                >
                  {PAYMENT_BANKS.map((item) => (
                    <option
                      key={item}
                      value={item}
                    >
                      {item}
                    </option>
                  ))}
                </select>
              </label>
              <label>
                No. Rekening
                <input
                  type="text"
                  inputMode="numeric"
                  maxLength={24}
                  value={draftBank.accountNumber}
                  disabled={saving}
                  onChange={(e) =>
                    setDraftBank((prev) => ({
                      ...prev,
                      accountNumber: e.target.value.replace(/[^0-9\s-]/g, ''),
                    }))
                  }
                  placeholder="Contoh: 5420881930"
                />
              </label>
            </div>
            <label>
              Atas Nama
              <input
                type="text"
                maxLength={80}
                value={draftBank.accountHolder}
                disabled={saving}
                onChange={(e) =>
                  setDraftBank((prev) => ({ ...prev, accountHolder: e.target.value }))
                }
                placeholder="Nama pemilik rekening"
              />
            </label>
            <label>
              NMID QRIS (opsional)
              <input
                type="text"
                maxLength={40}
                value={draftBank.qrisMerchantId}
                disabled={saving}
                onChange={(e) =>
                  setDraftBank((prev) => ({ ...prev, qrisMerchantId: e.target.value }))
                }
                placeholder="Contoh: ID1020001234567"
              />
            </label>
            {saveError && <p className="pay-channel-error">{saveError}</p>}
            <div className="pay-bank-editor-actions">
              <button
                type="button"
                className="button outline"
                disabled={saving}
                onClick={() => setEditing(false)}
              >
                Batal
              </button>
              <button
                type="button"
                className="button primary"
                disabled={
                  saving || !draftBank.accountNumber.trim() || !draftBank.accountHolder.trim()
                }
                onClick={() => void submitEditor()}
              >
                {saving ? 'Menyimpan…' : 'Simpan rekening'}
              </button>
            </div>
          </div>
        ) : (
          <div className="pay-bank-box">
            <div className="pay-bank-meta">
              <strong className="pay-bank-number">{resolvedProfile.accountNumber}</strong>
              <span className="pay-bank-holder">a.n. {resolvedProfile.accountHolder}</span>
            </div>
            <button
              type="button"
              className={copiedField === 'account' ? 'pay-copy-btn copied' : 'pay-copy-btn'}
              onClick={() => copyValue(rawAccount, 'account')}
            >
              {copiedField === 'account' ? (
                <>
                  <Check
                    size={13}
                    aria-hidden="true"
                  />
                  <span>Tersalin</span>
                </>
              ) : (
                <>
                  <Copy
                    size={13}
                    aria-hidden="true"
                  />
                  <span>Salin</span>
                </>
              )}
            </button>
          </div>
        )}

        {amount > 0 && (
          <div className="pay-channel-amount">
            <span>Nominal transfer</span>
            <strong>{money.format(amount)}</strong>
          </div>
        )}

        <p className="pay-channel-note">
          {recipientRole === 'produsen'
            ? hasSavedBank
              ? 'Rekening resmi dari profil produsen. Transfer lalu catat referensi bila ada.'
              : 'Produsen belum mengatur rekening resmi (tampil contoh otomatis). Tetap pastikan tujuan transfer sebelum menyimpan.'
            : hasSavedBank
              ? 'Tersimpan di profil usaha Anda. Pastikan dana masuk sebelum menyimpan transaksi.'
              : 'Rekening otomatis sementara. Klik Ubah untuk simpan rekening asli usaha Anda ke database.'}
        </p>
      </section>
    );
  }

  return (
    <section
      className={compact ? 'pay-channel-card compact' : 'pay-channel-card'}
      aria-label="Pembayaran Scan QRIS"
    >
      <div className="pay-channel-header">
        <div className="pay-channel-title">
          <span className="pay-bank-badge qris">QRIS</span>
          <span>Scan kode pembayaran</span>
        </div>
        {allowQrZoom && (
          <button
            type="button"
            className="pay-channel-edit-btn"
            onClick={() => setZoomed((prev) => !prev)}
          >
            {zoomed ? (
              <>
                <Minimize2
                  size={12}
                  aria-hidden="true"
                />
                <span>Perkecil</span>
              </>
            ) : (
              <>
                <Maximize2
                  size={12}
                  aria-hidden="true"
                />
                <span>Perbesar QR</span>
              </>
            )}
          </button>
        )}
      </div>

      <div className="pay-qris-stage">
        <div className="pay-qris-merchant">
          <strong>{cleanMerchant}</strong>
          {merchantCity && <span>{merchantCity}</span>}
        </div>
        <div className="pay-qris-frame">
          <QrisMatrix
            seedText={`${cleanMerchant}:${nmid}:${amount}`}
            zoomed={allowQrZoom && zoomed}
          />
        </div>
        <span className="pay-qris-nmid">NMID: {nmid}</span>
      </div>

      {amount > 0 && (
        <div className="pay-channel-amount">
          <span>Total bayar</span>
          <strong>{money.format(amount)}</strong>
        </div>
      )}

      <p className="pay-channel-note">
        {recipientRole === 'produsen'
          ? 'Scan QRIS produsen lewat aplikasi bank/e-wallet sebelum mencatat setoran.'
          : 'Minta pembeli scan QRIS lalu pastikan notifikasi pembayaran berhasil masuk.'}
      </p>
    </section>
  );
}
