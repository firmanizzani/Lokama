import { useRef, useState, type FormEvent } from 'react';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import { ArrowLeft, ArrowRight, Check, Plus, Trash2 } from 'lucide-react';
import { api, money, type Business, type Product } from '../../shared/lib/api';
import { usePrivate } from '../../shared/hooks/usePrivate';
import { Notice } from '../../shared/components/Notice';
import { categoryLabel } from '../../shared/lib/categories';
import {
  PartnerAvatar,
  PartnerPageHeading,
  PartnerPageState,
  type PartnerSession,
} from './PartnershipPages';
import './partnership-pages.css';
import { useAccount } from '../auth/session';

type ProductRow = { key: string; productID: string; quantity: number; price: string };
export function PartnershipWizard({ token, accountID }: PartnerSession) {
  const account = useAccount();
  const [params] = useSearchParams(),
    navigate = useNavigate(),
    cache = useQueryClient();
  const opportunity = params.get('opportunity') || '';
  const [partnerSearch, setPartnerSearch] = useState('');
  const [step, setStep] = useState(1),
    [target, setTarget] = useState(params.get('target') || ''),
    [position, setPosition] = useState(
      params.get('position') === 'retailer' ? 'retailer' : 'producer',
    ),
    [schedule, setSchedule] = useState(''),
    [note, setNote] = useState('');
  const [rows, setRows] = useState<ProductRow[]>([
    { key: crypto.randomUUID(), productID: params.get('product') || '', quantity: 1, price: '' },
  ]);
  const [error, setError] = useState(''),
    [pending, setPending] = useState(false),
    [completed, setCompleted] = useState(0);
  const attempts = useRef(new Map<string, string>()),
    done = useRef(new Set<string>()),
    lock = useRef(false);
  const stepTitle = useRef<HTMLHeadingElement>(null);
  const directory = useQuery({
    queryKey: ['discovery', 'wizard-partners', position, partnerSearch],
    queryFn: ({ signal }) =>
      api<Business[]>(
        '/businesses?' +
          new URLSearchParams({
            position: position === 'producer' ? 'retailer' : 'producer',
            q: partnerSearch.trim(),
          }),
        { signal },
      ),
  });
  const partner = useQuery({
    queryKey: ['discovery', 'detail', target],
    enabled: Boolean(target),
    queryFn: ({ signal }) =>
      api<Business>('/businesses/' + encodeURIComponent(target), { signal }).then((r) => r.data),
  });
  const ownProducts = usePrivate<Product[]>('/products', token, accountID, position === 'producer');
  const otherProducts = useQuery({
    queryKey: ['discovery', 'catalog', 'wizard', target],
    enabled: Boolean(target) && position === 'retailer',
    queryFn: ({ signal }) =>
      api<Product[]>('/products/public?' + new URLSearchParams({ business: target }), {
        signal,
      }).then((r) => r.data),
  });
  const source = position === 'producer' ? ownProducts : otherProducts;
  const products = source.data?.filter((p) => !p.archived) || [];
  const partnerOptions =
    directory.data?.data.filter((b) => b.slug !== account.data?.business?.slug) || [];
  function updateRow(key: string, patch: Partial<ProductRow>) {
    setRows((old) => old.map((row) => (row.key === key ? { ...row, ...patch } : row)));
  }
  function changeStep(next: number) {
    setError('');
    setStep(next);
    requestAnimationFrame(() => stepTitle.current?.focus());
  }
  function next(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError('');
    if (step >= 3) return;
    if (step === 1) {
      if (target === account.data?.business?.slug) {
        setError('Pilih usaha lain sebagai calon mitra.');
        return;
      }
      if (!partner.data) {
        setError('Pilih usaha mitra yang bisa diakses.');
        return;
      }
      if (
        (position === 'producer' && !partner.data.accepts_consignment) ||
        (position === 'retailer' && !partner.data.supplies_products)
      ) {
        setError('Peran mitra tidak sesuai dengan jenis kerja sama. Pilih jenis atau mitra lain.');
        return;
      }
    }
    if (step === 2) {
      if (
        rows.length === 0 ||
        rows.some(
          (row) =>
            !products.some((p) => p.id === row.productID) ||
            !Number.isInteger(row.quantity) ||
            row.quantity < 1 ||
            row.quantity > 1000000,
        )
      ) {
        setError('Pilih produk dan isi jumlah 1–1.000.000 untuk setiap baris.');
        return;
      }
      if (new Set(rows.map((r) => r.productID)).size !== rows.length) {
        setError('Produk yang sama cukup ditulis sekali. Ubah jumlahnya bila perlu.');
        return;
      }
    }
    changeStep(step + 1);
  }
  async function send() {
    if (lock.current) return;
    lock.current = true;
    setPending(true);
    setError('');
    try {
      for (const row of rows) {
        if (done.current.has(row.key)) continue;
        const priceNote = row.price
          ? `\nUsulan harga per unit: ${money.format(Number(row.price))}. Harga akhir mengikuti kesepakatan kedua pihak.`
          : '';
        const body = {
          target_slug: target,
          opportunity_id: opportunity,
          position,
          product_id: row.productID,
          quantity: row.quantity,
          schedule,
          note: (note + priceNote).trim(),
        };
        if (body.note.length > 800)
          throw new Error(
            'Pesan dan usulan harga melebihi batas 800 karakter. Kembali untuk mempersingkat pesan.',
          );
        const identity = JSON.stringify(body);
        const key = attempts.current.get(identity) || crypto.randomUUID();
        attempts.current.set(identity, key);
        await api('/applications', { method: 'POST', token, key, body });
        done.current.add(row.key);
        setCompleted(done.current.size);
      }
      await Promise.all([
        cache.invalidateQueries({ queryKey: ['trade', accountID] }),
        cache.invalidateQueries({ queryKey: ['discovery'] }),
      ]);
      navigate('/app/kemitraan?view=applications&sent=1', { replace: true });
    } catch (err) {
      setError(
        (err instanceof Error ? err.message : 'Pengajuan belum dapat dikirim.') +
          (done.current.size
            ? ` ${done.current.size} produk sudah terkirim; coba lagi untuk melanjutkan sisanya.`
            : ''),
      );
    } finally {
      lock.current = false;
      setPending(false);
    }
  }
  return (
    <div className="partner-wizard">
      <PartnerPageHeading
        title={step === 1 ? 'Ajukan Kemitraan' : step === 2 ? 'Detail Produk' : 'Konfirmasi'}
        subtitle="Isi detail pengajuan kerja sama dengan mitra."
      />
      <ol
        className="partner-wizard-steps"
        aria-label="Langkah pengajuan"
      >
        {['Data Pengajuan', 'Detail Produk', 'Konfirmasi'].map((title, i) => (
          <li
            key={title}
            aria-current={step === i + 1 ? 'step' : undefined}
            className={step >= i + 1 ? 'is-reached' : ''}
          >
            <span>{step > i + 1 ? <Check size={13} /> : i + 1}</span>
            {title}
          </li>
        ))}
      </ol>
      <h2
        ref={stepTitle}
        tabIndex={-1}
        className="partner-sr-only"
      >
        Langkah {step}: {['Data pengajuan', 'Detail produk', 'Konfirmasi pengajuan'][step - 1]}
      </h2>
      {error && <Notice error>{error}</Notice>}
      {partner.data && (
        <div className="partner-wizard-peer">
          <PartnerAvatar
            name={partner.data.name}
            imageID={partner.data.image_id}
          />
          <div>
            <strong>{partner.data.name}</strong>
            <span>
              {categoryLabel(partner.data.category)} · {partner.data.city}
            </span>
          </div>
        </div>
      )}
      <form
        className="partner-wizard-form"
        onSubmit={next}
      >
        {step === 1 && (
          <section className="partner-detail-panel">
            <h3>Data Pengajuan</h3>
            {!opportunity && (
              <label>
                Cari usaha mitra
                <input
                  type="search"
                  value={partnerSearch}
                  maxLength={100}
                  onChange={(event) => setPartnerSearch(event.target.value)}
                  placeholder="Ketik nama toko atau produsen"
                />
              </label>
            )}
            <div className="partner-form-grid">
              <label>
                Pilih Mitra / Usaha *
                <select
                  value={target}
                  required
                  disabled={Boolean(opportunity) || pending}
                  onChange={(e) => {
                    setTarget(e.target.value);
                    setRows([{ key: crypto.randomUUID(), productID: '', quantity: 1, price: '' }]);
                  }}
                >
                  <option value="">Pilih mitra</option>
                  {target && !partnerOptions.some((b) => b.slug === target) && (
                    <option value={target}>{partner.data?.name || 'Memuat mitra…'}</option>
                  )}
                  {partnerOptions.map((b) => (
                    <option
                      key={b.slug}
                      value={b.slug}
                    >
                      {b.name} · {b.city}
                    </option>
                  ))}
                </select>
              </label>
              <label>
                Jenis Kerja Sama *
                <select
                  value={position}
                  disabled={Boolean(opportunity) || pending}
                  onChange={(e) => {
                    setPosition(e.target.value);
                    setRows([{ key: crypto.randomUUID(), productID: '', quantity: 1, price: '' }]);
                  }}
                >
                  <option value="retailer">Penerima titipan</option>
                  <option value="producer">Produsen pengirim titipan</option>
                </select>
              </label>
            </div>
            {directory.error && <Notice error>{directory.error.message}</Notice>}
            {target && partner.error && <Notice error>{partner.error.message}</Notice>}
            <label>
              Jadwal pengiriman *
              <input
                value={schedule}
                onChange={(e) => setSchedule(e.target.value)}
                required
                minLength={2}
                maxLength={120}
                placeholder="Contoh: setiap Senin sebelum pukul 10.00"
              />
            </label>
            <label>
              Pesan Pengajuan
              <textarea
                value={note}
                onChange={(e) => setNote(e.target.value)}
                maxLength={650}
                rows={5}
                placeholder="Tulis pesan untuk calon mitra, misalnya rencana kerja sama dan kebutuhan Anda."
              />
            </label>
            <p className="partner-explanation">
              {position === 'retailer'
                ? 'Anda meminta produk dari katalog produsen untuk dititipkan di toko Anda.'
                : 'Anda menawarkan produk usaha Anda untuk dititipkan di toko mitra.'}
            </p>
          </section>
        )}
        {step === 2 && (
          <section className="partner-detail-panel">
            <h3>Produk yang Diajukan</h3>
            <PartnerPageState
              loading={source.isPending}
              error={source.error}
              retry={() => void source.refetch()}
              empty={products.length === 0}
              message="Belum ada produk yang bisa diajukan. Pastikan katalog produsen berisi produk aktif."
            >
              <div className="partner-wizard-table">
                <table>
                  <thead>
                    <tr>
                      <th>Nama Produk</th>
                      <th>Kategori</th>
                      <th>Jumlah</th>
                      <th>Usulan harga / unit (opsional)</th>
                      <th>
                        <span className="partner-sr-only">Hapus</span>
                      </th>
                    </tr>
                  </thead>
                  <tbody>
                    {rows.map((row, i) => {
                      const product = products.find((p) => p.id === row.productID);
                      return (
                        <tr key={row.key}>
                          <td>
                            <label>
                              <span className="partner-sr-only">Produk {i + 1}</span>
                              <select
                                required
                                value={row.productID}
                                onChange={(e) => updateRow(row.key, { productID: e.target.value })}
                              >
                                <option value="">Pilih produk</option>
                                {products.map((p) => (
                                  <option
                                    key={p.id}
                                    value={p.id}
                                    disabled={rows.some(
                                      (r) => r.key !== row.key && r.productID === p.id,
                                    )}
                                  >
                                    {p.name}
                                  </option>
                                ))}
                              </select>
                            </label>
                          </td>
                          <td>{product ? categoryLabel(product.category) : '—'}</td>
                          <td>
                            <label>
                              <span className="partner-sr-only">Jumlah produk {i + 1}</span>
                              <input
                                type="number"
                                min={1}
                                max={1000000}
                                required
                                value={row.quantity}
                                onChange={(e) =>
                                  updateRow(row.key, { quantity: Number(e.target.value) })
                                }
                              />
                            </label>
                            {product && <small>{product.unit}</small>}
                          </td>
                          <td>
                            <label>
                              <span className="partner-sr-only">Usulan harga produk {i + 1}</span>
                              <input
                                type="number"
                                min={1}
                                max={1000000000}
                                value={row.price}
                                placeholder={
                                  product && (product.public_price ?? product.price_amount) != null
                                    ? String(product.public_price ?? product.price_amount)
                                    : 'Tidak diisi'
                                }
                                onChange={(e) => updateRow(row.key, { price: e.target.value })}
                              />
                            </label>
                          </td>
                          <td>
                            <button
                              className="partner-row-menu is-delete"
                              type="button"
                              aria-label={`Hapus produk ${i + 1}`}
                              onClick={() => setRows((old) => old.filter((r) => r.key !== row.key))}
                            >
                              <Trash2 size={17} />
                            </button>
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
              <button
                type="button"
                className="button primary"
                disabled={rows.length >= products.length}
                onClick={() =>
                  setRows((old) => [
                    ...old,
                    { key: crypto.randomUUID(), productID: '', quantity: 1, price: '' },
                  ])
                }
              >
                <Plus size={16} />
                Tambah Produk
              </button>
              <p className="partner-explanation">
                Usulan harga dicantumkan pada pesan pengajuan. Harga final ditentukan dalam
                kesepakatan bersama. Setiap produk menjadi satu pengajuan.
              </p>
            </PartnerPageState>
          </section>
        )}
        {step === 3 && (
          <section className="partner-detail-panel">
            <h3>Ringkasan Pengajuan</h3>
            <dl className="partner-confirmation">
              <div>
                <dt>Mitra / Usaha</dt>
                <dd>{partner.data?.name || target}</dd>
              </div>
              <div>
                <dt>Jenis Kerja Sama</dt>
                <dd>
                  {position === 'retailer' ? 'Penerima titipan' : 'Produsen pengirim titipan'}
                </dd>
              </div>
              <div>
                <dt>Produk</dt>
                <dd>
                  {rows.map((row) => (
                    <p key={row.key}>
                      {products.find((p) => p.id === row.productID)?.name} ({row.quantity}{' '}
                      {products.find((p) => p.id === row.productID)?.unit || 'unit'})
                      {row.price && <> · Usulan {money.format(Number(row.price))}/unit</>}
                    </p>
                  ))}
                </dd>
              </div>
              <div>
                <dt>Jadwal</dt>
                <dd>{schedule}</dd>
              </div>
              <div>
                <dt>Pesan</dt>
                <dd>{note || 'Tidak ada pesan tambahan.'}</dd>
              </div>
            </dl>
            <p className="partner-explanation">
              Periksa kembali data sebelum mengirim. Calon mitra akan menerima {rows.length}{' '}
              pengajuan produk dan dapat menanggapinya.
            </p>
            {pending && (
              <Notice>
                Mengirim {completed} dari {rows.length} produk…
              </Notice>
            )}
          </section>
        )}
        <footer className="partner-wizard-footer">
          {step === 1 ? (
            <Link
              className="button outline"
              to="/app/kemitraan?view=applications"
            >
              Batal
            </Link>
          ) : (
            <button
              type="button"
              className="button outline"
              disabled={pending || done.current.size > 0}
              onClick={() => changeStep(step - 1)}
            >
              <ArrowLeft size={14} />
              Kembali
            </button>
          )}
          {step < 3 ? (
            <button
              className="button primary"
              disabled={Boolean(
                (step === 1 && (!partner.data || partner.isPending)) ||
                (step === 2 && (!products.length || source.isPending)),
              )}
            >
              Lanjut <ArrowRight size={15} />
            </button>
          ) : (
            <button
              type="button"
              className="button primary"
              disabled={pending}
              onClick={() => void send()}
            >
              {pending
                ? 'Mengirim…'
                : done.current.size
                  ? 'Lanjutkan Pengiriman'
                  : 'Kirim Pengajuan'}
            </button>
          )}
        </footer>
      </form>
    </div>
  );
}
