import { InventoryWorkspace } from '../inventory/InventoryWorkspace';
import { WorkspacePageHeading } from '../workspace/WorkspacePageHeading';
import './cooperation.css';
import {
  ConsignmentForm,
  ConsignmentTable,
  ConsignmentDetail,
  ConsignmentStatus,
} from './ConsignmentUI';
import { PartnershipCard, type PartnershipCardData } from './PartnershipCard';
import {
  PartnershipApplications,
  PartnershipDetail,
  PartnershipOpportunities,
} from './PartnershipPages';
import { PartnershipWizard } from './PartnershipWizard';
import { categoryLabel } from '../../shared/lib/categories';
import { OperationsSummary } from '../workspace/OperationsSummary';
export { PublicOpportunities } from './PublicOpportunities';
import { CatalogImage } from '../../shared/components/Media';
import { useConfirmDialog } from '../../shared/components/ConfirmDialog';
import { type FormEvent, type ReactNode, useState } from 'react';
import {
  ArrowRight,
  Handshake,
  FileText,
  Truck,
  PackageCheck,
  Boxes,
  Search,
  Plus,
  Layers,
  CalendarDays,
  Sparkles,
} from 'lucide-react';
import { Link, useSearchParams } from 'react-router-dom';
import { money } from '../../shared/lib/api';
import { Notice } from '../../shared/components/Notice';
import { BrowseStatus } from '../../shared/components/BrowseStatus';
import { CategorySelect } from '../../shared/components/CategorySelect';
import { usePrivate } from '../../shared/hooks/usePrivate';
import { useTradeAction } from '../../shared/hooks/useTradeAction';

type Opportunity = {
  id: string;
  version: number;
  seeking: 'producer' | 'retailer';
  status: string;
  title: string;
  category: string;
  region: string;
  quantity: number;
  unit: string;
  schedule: string;
  requirements: string;
  business_name?: string;
  business_slug?: string;
  business_image_id?: string | null;
};
type Agreement = {
  id: string;
  revision: number;
  state: string;
  acceptances: string[];
  unit_sale_price: number;
  unit_settlement_price: number;
  min_quantity: number;
  settlement_due_days: number;
  delivery_terms: string;
  return_terms: string;
  loss_terms: string;
  ending_terms: string;
};
type Partnership = PartnershipCardData & {
  id: string;
  version: number;
  status: string;
  product_id: string;
  product_name: string;
  producer_name: string;
  retailer_name: string;
  viewer_id: string;
  producer_id: string;
  retailer_id: string;
  agreements: Agreement[];
};
type StockLine = {
  id: string;
  image_id?: string | null;
  product_id: string;
  product_name: string;
  unit: string;
  lot_code: string;
  available_quantity: number;
  expires_on?: string | null;
  transit_quantity?: number;
  status?: string;
  quantity?: number;
  received_quantity?: number;
};
type Shipment = StockLine & {
  partnership_id: string;
  dispatched_at: string;
  version: number;
  retailer_id: string;
  producer_id: string;
  viewer_id: string;
};
type Inventory = { own: StockLine[]; incoming: StockLine[]; outgoing: StockLine[] };
type WorkSection = 'opportunities' | 'partnerships' | 'stock' | 'shipments';

const labels: Record<string, string> = {
  draft: 'Draf',
  published: 'Terbit',
  closed: 'Ditutup',
  archived: 'Diarsipkan',
  pending: 'Menunggu tanggapan',
  accepted: 'Diterima',
  rejected: 'Ditolak',
  withdrawn: 'Ditarik',
  negotiating: 'Menunggu kesepakatan',
  active: 'Aktif',
  ended: 'Berakhir',
  proposed: 'Diusulkan',
  in_transit: 'Dalam perjalanan',
  partially_received: 'Diterima sebagian',
  received: 'Diterima',
  own: 'Stok sendiri',
  transit: 'Dalam perjalanan',
  consignment: 'Titipan',
  opening: 'Stok awal',
  dispatch: 'Pengiriman',
  receipt: 'Penerimaan',
  sale: 'Penjualan',
  return: 'Retur',
  adjustment: 'Penyesuaian',
  correction: 'Koreksi',
  hold: 'Ditahan',
  damaged: 'Rusak',
};
const label = (key: string | undefined) => (key ? labels[key] || key : '');
const message = (err: unknown) =>
  err instanceof Error ? err.message : 'Permintaan gagal. Coba lagi.';
const text = (form: FormData, name: string) => String(form.get(name) || '').trim();
const integer = (form: FormData, name: string) => Number(form.get(name));
const version = (expected_version: number) => ({ expected_version });

function Editor({
  title,
  action,
  submit,
  pending,
  children,
}: {
  title: string;
  action: string;
  submit: (data: FormData) => Promise<boolean>;
  pending: string;
  children: ReactNode;
}) {
  async function handle(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const form = e.currentTarget;
    if (await submit(new FormData(form))) {
      form.reset();
      form.closest('dialog')?.close();
    }
  }
  return (
    <form
      className="editor form-stack"
      onSubmit={handle}
    >
      <h2>{title}</h2>
      {children}
      <button
        className="button primary"
        disabled={Boolean(pending)}
      >
        {action}
      </button>
    </form>
  );
}

function OwnOpportunities({
  token,
  accountID,
  embedded = false,
}: {
  token: string;
  accountID: string;
  embedded?: boolean;
}) {
  const opportunities = usePrivate<Opportunity[]>('/opportunities/me', token, accountID);
  const action = useTradeAction(token);
  return (
    <>
      {!embedded && (
        <WorkspacePageHeading>
          <h1>Peluang usaha</h1>
          <p>
            Buat kebutuhan produk atau ajakan untuk toko mitra. Terbitkan profil usaha terlebih
            dahulu agar peluang tampil publik.
          </p>
        </WorkspacePageHeading>
      )}
      {action.feedback}
      <Editor
        title="Buat draf peluang"
        action="Simpan draf"
        pending={action.pending}
        submit={(f) =>
          action.send(
            '/opportunities',
            {
              seeking: text(f, 'seeking'),
              title: text(f, 'title'),
              category: text(f, 'category'),
              region: text(f, 'region'),
              quantity: integer(f, 'quantity'),
              unit: text(f, 'unit'),
              schedule: text(f, 'schedule'),
              requirements: text(f, 'requirements'),
            },
            'Draf peluang disimpan.',
          )
        }
      >
        <div className="form-grid">
          <label>
            Judul
            <input
              name="title"
              required
              minLength={3}
              maxLength={100}
            />
          </label>
          <label>
            Kebutuhan
            <select name="seeking">
              <option value="producer">Mencari produk</option>
              <option value="retailer">Mencari toko</option>
            </select>
          </label>
        </div>
        <div className="form-grid">
          <CategorySelect
            name="category"
            optional={false}
            defaultValue="lainnya"
          />
          <label>
            Wilayah
            <input
              name="region"
              required
              minLength={2}
              maxLength={80}
            />
          </label>
        </div>
        <div className="form-grid">
          <label>
            Jumlah
            <input
              name="quantity"
              type="number"
              min={1}
              max={1000000}
              required
            />
          </label>
          <label>
            Satuan
            <input
              name="unit"
              required
              maxLength={20}
            />
          </label>
        </div>
        <label>
          Jadwal
          <input
            name="schedule"
            required
            minLength={2}
            maxLength={120}
            placeholder="Contoh setiap Jumat"
          />
        </label>
        <label>
          Persyaratan
          <textarea
            name="requirements"
            rows={3}
            maxLength={800}
          />
        </label>
      </Editor>
      <BrowseStatus
        error={opportunities.error}
        loading={opportunities.isPending}
        empty={opportunities.data?.length === 0}
        retry={() => void opportunities.refetch()}
      >
        <div className="workspace-list">
          {opportunities.data?.map((o) => {
            const transition =
              o.status === 'draft'
                ? ['publish', 'Terbitkan']
                : o.status === 'published'
                  ? ['close', 'Tutup']
                  : o.status === 'closed'
                    ? ['archive', 'Arsipkan']
                    : null;
            return (
              <article key={o.id}>
                <div>
                  <h2>{o.title}</h2>
                  <p>
                    {o.region} · {o.quantity} {o.unit} · {label(o.status)}
                  </p>
                </div>
                {transition && (
                  <button
                    className="button outline"
                    disabled={Boolean(action.pending)}
                    onClick={() =>
                      void action.send(
                        '/opportunities/' + o.id + '/' + transition[0],
                        version(o.version),
                        'Status peluang diperbarui.',
                      )
                    }
                  >
                    {transition[1]}
                  </button>
                )}
              </article>
            );
          })}
        </div>
      </BrowseStatus>
    </>
  );
}

const standardAgreementTerms = {
  minimum: '10',
  days: '14',
  delivery: 'Barang dikirim produsen setiap awal minggu ke toko dalam kondisi baik dan tersegel.',
  returns:
    'Produk yang tidak terjual atau mendekati kedaluwarsa (H-7) dikembalikan ke produsen.',
  loss: 'Barang rusak atau hilang selama berada di toko menjadi tanggung jawab pihak toko.',
  ending:
    'Pengakhiran kerja sama disampaikan minimal 7 hari sebelumnya dan seluruh setoran diselesaikan.',
};

function AgreementProposalForm({
  partnership: k,
  action,
}: {
  partnership: Partnership;
  action: ReturnType<typeof useTradeAction>;
}) {
  const latest =
    k.agreements.length > 0
      ? [...k.agreements].sort((a, b) => b.revision - a.revision)[0]
      : undefined;
  const [sale, setSale] = useState('');
  const [settle, setSettle] = useState('');
  const [minimum, setMinimum] = useState('');
  const [days, setDays] = useState('');
  const [delivery, setDelivery] = useState('');
  const [returns, setReturns] = useState('');
  const [loss, setLoss] = useState('');
  const [ending, setEnding] = useState('');
  const [formError, setFormError] = useState('');

  const saleNum = Number(sale);
  const settleNum = Number(settle);
  const hasPrices =
    sale.trim() !== '' && settle.trim() !== '' && Number.isFinite(saleNum) && Number.isFinite(settleNum);
  const margin = saleNum - settleNum;
  const marginPct = saleNum > 0 ? Math.round((margin / saleNum) * 100) : 0;

  function applyStandardTemplate() {
    if (!minimum.trim()) setMinimum(standardAgreementTerms.minimum);
    if (!days.trim()) setDays(standardAgreementTerms.days);
    setDelivery(standardAgreementTerms.delivery);
    setReturns(standardAgreementTerms.returns);
    setLoss(standardAgreementTerms.loss);
    setEnding(standardAgreementTerms.ending);
    setFormError('');
  }

  function copyLatestAgreement() {
    if (!latest) return;
    setSale(String(latest.unit_sale_price));
    setSettle(String(latest.unit_settlement_price));
    setMinimum(String(latest.min_quantity));
    setDays(String(latest.settlement_due_days));
    setDelivery(latest.delivery_terms);
    setReturns(latest.return_terms);
    setLoss(latest.loss_terms);
    setEnding(latest.ending_terms);
    setFormError('');
  }

  async function handleSubmit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setFormError('');
    const minimumNum = Number(minimum);
    const daysNum = Number(days);
    if (!sale.trim() || !Number.isInteger(saleNum) || saleNum < 1 || saleNum > 1_000_000_000) {
      setFormError('Isi harga jual per unit dengan angka bulat minimal Rp 1.');
      return;
    }
    if (!settle.trim() || !Number.isInteger(settleNum) || settleNum < 1 || settleNum > 1_000_000_000) {
      setFormError('Isi harga setor per unit dengan angka bulat minimal Rp 1.');
      return;
    }
    if (settleNum > saleNum) {
      setFormError('Harga setor tidak boleh melebihi harga jual per unit.');
      return;
    }
    if (
      !minimum.trim() ||
      !Number.isInteger(minimumNum) ||
      minimumNum < 1 ||
      minimumNum > 1_000_000
    ) {
      setFormError('Isi minimal kirim dengan angka minimal 1 unit.');
      return;
    }
    if (!days.trim() || !Number.isInteger(daysNum) || daysNum < 1 || daysNum > 90) {
      setFormError('Isi tenggat setoran antara 1 sampai 90 hari.');
      return;
    }
    if (
      [delivery, returns, loss, ending].some(
        (val) => val.trim().length < 2 || val.trim().length > 800,
      )
    ) {
      setFormError(
        'Lengkapi ketentuan pengiriman, retur, rusak/hilang, dan pengakhiran (2–800 karakter).',
      );
      return;
    }

    const ok = await action.send(
      '/partnerships/' + k.id + '/agreements',
      {
        expected_version: k.version,
        unit_sale_price: saleNum,
        unit_settlement_price: settleNum,
        min_quantity: minimumNum,
        settlement_due_days: daysNum,
        delivery_terms: delivery.trim(),
        return_terms: returns.trim(),
        loss_terms: loss.trim(),
        ending_terms: ending.trim(),
      },
      'Versi kesepakatan diusulkan.',
    );
    if (ok) {
      setSale('');
      setSettle('');
      setMinimum('');
      setDays('');
      setDelivery('');
      setReturns('');
      setLoss('');
      setEnding('');
    }
  }

  return (
    <form
      className="editor form-stack"
      noValidate
      onSubmit={handleSubmit}
    >
      <div className="agreement-editor-header">
        <div>
          <h2>Ketentuan titip jual</h2>
          <p>Isi harga dan aturan kerja sama. Kedua pihak menyetujui versi yang sama.</p>
        </div>
        <div className="agreement-template-actions">
          {latest && (
            <button
              type="button"
              className="button outline"
              onClick={copyLatestAgreement}
            >
              Salin versi {latest.revision}
            </button>
          )}
          <button
            type="button"
            className="button outline"
            onClick={applyStandardTemplate}
          >
            <Sparkles
              size={14}
              aria-hidden="true"
            />
            Isi template standar
          </button>
        </div>
      </div>

      <div className="form-grid">
        <label>
          Harga jual per unit (Rp) *
          <input
            name="sale"
            type="number"
            min={1}
            max={1000000000}
            placeholder="Contoh: 15000"
            value={sale}
            onChange={(e) => setSale(e.target.value)}
            required
          />
          <small className="agreement-field-hint">Harga yang dibayar pembeli di toko.</small>
        </label>
        <label>
          Harga setor per unit (Rp) *
          <input
            name="settle"
            type="number"
            min={1}
            max={1000000000}
            placeholder="Contoh: 12000"
            value={settle}
            onChange={(e) => setSettle(e.target.value)}
            required
          />
          <small className="agreement-field-hint">
            Nominal disetor toko ke produsen per unit laku.
          </small>
        </label>
      </div>

      <div
        className={
          hasPrices && settleNum > saleNum
            ? 'agreement-margin-preview is-error'
            : hasPrices && saleNum > 0
              ? 'agreement-margin-preview'
              : 'agreement-margin-preview is-hint'
        }
      >
        {hasPrices && settleNum > saleNum
          ? 'Harga setor tidak boleh lebih besar dari harga jual per unit.'
          : hasPrices && saleNum > 0
            ? `Bagian / komisi toko: ${money.format(margin)} / unit (${marginPct}%) · Produsen terima: ${money.format(settleNum)} / unit`
            : 'Isi harga jual dan harga setor untuk melihat perhitungan bagian toko otomatis.'}
      </div>

      <div className="form-grid">
        <label>
          Minimal kirim (unit) *
          <input
            name="minimum"
            type="number"
            min={1}
            max={1000000}
            placeholder="Contoh: 10"
            value={minimum}
            onChange={(e) => setMinimum(e.target.value)}
            required
          />
          <small className="agreement-field-hint">Jumlah minimal sekali pengiriman.</small>
        </label>
        <label>
          Tenggat setoran (hari) *
          <input
            name="days"
            type="number"
            min={1}
            max={90}
            placeholder="Contoh: 14"
            value={days}
            onChange={(e) => setDays(e.target.value)}
            required
          />
          <small className="agreement-field-hint">Batas pelunasan 1–90 hari setelah tagihan.</small>
        </label>
      </div>

      <div className="form-grid">
        <label>
          Pengiriman *
          <textarea
            name="delivery"
            required
            minLength={2}
            maxLength={800}
            rows={2}
            placeholder="Contoh: Dikirim setiap Senin ke toko dalam kondisi tersegel."
            value={delivery}
            onChange={(e) => setDelivery(e.target.value)}
          />
        </label>
        <label>
          Retur *
          <textarea
            name="returns"
            required
            minLength={2}
            maxLength={800}
            rows={2}
            placeholder="Contoh: Sisa barang atau H-7 kedaluwarsa dikembalikan."
            value={returns}
            onChange={(e) => setReturns(e.target.value)}
          />
        </label>
      </div>

      <div className="form-grid">
        <label>
          Rusak atau hilang *
          <textarea
            name="loss"
            required
            minLength={2}
            maxLength={800}
            rows={2}
            placeholder="Contoh: Kerusakan atau kehilangan di toko ditanggung toko."
            value={loss}
            onChange={(e) => setLoss(e.target.value)}
          />
        </label>
        <label>
          Pengakhiran *
          <textarea
            name="ending"
            required
            minLength={2}
            maxLength={800}
            rows={2}
            placeholder="Contoh: Info minimal 7 hari dan setoran lunas."
            value={ending}
            onChange={(e) => setEnding(e.target.value)}
          />
        </label>
      </div>

      {formError && <Notice error>{formError}</Notice>}

      <button
        className="button primary"
        disabled={Boolean(action.pending)}
      >
        {action.pending ? 'Mengirim…' : 'Kirim usulan'}
      </button>
    </form>
  );
}

function AgreementView({
  g,
  k,
  action,
}: {
  g: Agreement;
  k: Partnership;
  action: ReturnType<typeof useTradeAction>;
}) {
  return (
    <div className="editor agreement agreement-view">
      <div className="agreement-view-header">
        <div className="agreement-view-title">
          <h3>Versi {g.revision}</h3>
          <span
            className="agreement-state-badge"
            data-state={g.state}
          >
            {label(g.state)}
          </span>
        </div>
        <span className="agreement-approval-pill">
          {g.acceptances.length} dari 2 persetujuan
        </span>
      </div>
      <div className="agreement-summary-grid">
        <div>
          <span>Harga jual</span>
          <strong>{money.format(g.unit_sale_price)}</strong>
        </div>
        <div>
          <span>Harga setor</span>
          <strong>{money.format(g.unit_settlement_price)}</strong>
        </div>
        <div className="is-accent">
          <span>Bagian toko</span>
          <strong>{money.format(g.unit_sale_price - g.unit_settlement_price)}</strong>
        </div>
        <div>
          <span>Minimal kirim</span>
          <strong>{g.min_quantity} unit</strong>
        </div>
        <div>
          <span>Tenggat setoran</span>
          <strong>{g.settlement_due_days} hari</strong>
        </div>
      </div>
      <details className="agreement-terms-details">
        <summary>Ketentuan lengkap</summary>
        <dl className="agreement-terms-list">
          <div>
            <dt>Pengiriman</dt>
            <dd>{g.delivery_terms}</dd>
          </div>
          <div>
            <dt>Retur</dt>
            <dd>{g.return_terms}</dd>
          </div>
          <div>
            <dt>Barang rusak atau hilang</dt>
            <dd>{g.loss_terms}</dd>
          </div>
          <div>
            <dt>Pengakhiran</dt>
            <dd>{g.ending_terms}</dd>
          </div>
        </dl>
      </details>
      {k.status !== 'ended' && g.state === 'proposed' && !g.acceptances.includes(k.viewer_id) && (
        <div className="agreement-view-actions">
          <button
            className="button primary"
            disabled={Boolean(action.pending)}
            onClick={() =>
              void action.send(
                '/agreements/' + g.id + '/accept',
                version(g.revision),
                'Persetujuan versi ini tersimpan.',
              )
            }
          >
            Setujui versi {g.revision}
          </button>
        </div>
      )}
    </div>
  );
}

function PartnershipSpace({ token, accountID }: { token: string; accountID: string }) {
  const [params, setParams] = useSearchParams();
  const requestedView = params.get('view');
  const view =
    requestedView === 'applications' || requestedView === 'start' || requestedView === 'detail'
      ? requestedView
      : requestedView === 'partners'
        ? 'partners'
        : params.has('target')
          ? 'start'
          : 'partners';

  const [partnerSearch, setPartnerSearch] = useState('');
  const [positionFilter, setPositionFilter] = useState('all');
  const statusFilter = params.get('status') || 'active';
  const partnerships = usePrivate<Partnership[]>('/partnerships', token, accountID);
  const action = useTradeAction(token);
  const { confirm, dialog: confirmDialog } = useConfirmDialog();
  const negotiatingCount =
    partnerships.data?.filter((k) => k.status === 'negotiating').length ?? 0;
  const visiblePartnerships = (partnerships.data || []).filter((k) => {
    const isProducer = k.producer_id === k.viewer_id;
    const peer = k.partner_name || (isProducer ? k.retailer_name : k.producer_name);
    const matchesSearch =
      `${peer} ${k.product_name} ${categoryLabel(k.partner_category || k.product_category)}`
        .toLocaleLowerCase('id-ID')
        .includes(partnerSearch.trim().toLocaleLowerCase('id-ID'));
    return (
      (statusFilter === 'all' || k.status === statusFilter) &&
      matchesSearch &&
      (positionFilter === 'all' || (positionFilter === 'producer' ? isProducer : !isProducer))
    );
  });
  const listTitle =
    statusFilter === 'negotiating'
      ? 'Menunggu Kesepakatan'
      : statusFilter === 'ended'
        ? 'Riwayat Mitra'
        : statusFilter === 'all'
          ? 'Semua Mitra'
          : 'Daftar Mitra';
  if (view === 'applications')
    return (
      <PartnershipApplications
        token={token}
        accountID={accountID}
      />
    );
  if (view === 'start')
    return (
      <PartnershipWizard
        token={token}
        accountID={accountID}
      />
    );
  if (view === 'detail')
    return (
      <PartnershipDetail
        token={token}
        accountID={accountID}
      />
    );
  return (
    <>
      <WorkspacePageHeading>
        <h1>Kemitraan</h1>
        <p>Kelola jaringan mitra, pengajuan, dan kesepakatan usaha Anda.</p>
      </WorkspacePageHeading>
      {action.feedback}
      <div className="cooperation-content">
        {view === 'partners' && (
          <>
            <section
              className="partnership-panel"
              aria-label="Daftar mitra"
            >
              <div className="partnership-panel-heading">
                <div>
                  <h2>
                    {listTitle}
                    <span className="partnership-count">
                      {partnerships.isPending ? '…' : visiblePartnerships.length} mitra
                    </span>
                  </h2>
                  <p>Daftar mitra yang sudah terjalin kerja sama dengan usaha Anda.</p>
                </div>
                <Link
                  className="button primary"
                  to="/umkm"
                >
                  <Plus
                    size={18}
                    aria-hidden="true"
                  />
                  Cari Mitra
                </Link>
              </div>
              <div className="partnership-toolbar">
                <label className="partnership-search">
                  <Search
                    size={18}
                    aria-hidden="true"
                  />
                  <span className="sr-only">Cari mitra, produk, atau kategori</span>
                  <input
                    type="search"
                    placeholder="Cari nama mitra, produk, atau kategori..."
                    value={partnerSearch}
                    onChange={(event) => setPartnerSearch(event.target.value)}
                  />
                </label>
                <label className="partnership-position">
                  <Layers
                    size={18}
                    aria-hidden="true"
                  />
                  <span className="sr-only">Posisi usaha Anda</span>
                  <select
                    value={positionFilter}
                    onChange={(event) => setPositionFilter(event.target.value)}
                  >
                    <option value="all">Semua Posisi</option>
                    <option value="retailer">Penerima titipan</option>
                    <option value="producer">Produsen</option>
                  </select>
                </label>
                <label className="partnership-status-filter">
                  <span className="sr-only">Status kemitraan</span>
                  <select
                    value={statusFilter}
                    onChange={(event) =>
                      setParams((previous) => {
                        const next = new URLSearchParams(previous);
                        next.set('status', event.target.value);
                        return next;
                      })
                    }
                  >
                    <option value="active">Aktif</option>
                    <option value="negotiating">Perlu kesepakatan</option>
                    <option value="ended">Berakhir</option>
                    <option value="all">Semua Status</option>
                  </select>
                </label>
              </div>
              {statusFilter === 'active' && negotiatingCount > 0 && (
                <Notice>
                  Ada {negotiatingCount} kemitraan baru yang menunggu kesepakatan.{' '}
                  <button
                    type="button"
                    className="text-link"
                    onClick={() => setParams({ view: 'partners', status: 'negotiating' })}
                  >
                    Lihat sekarang
                  </button>
                </Notice>
              )}
              {!partnerships.isPending &&
                !partnerships.error &&
                visiblePartnerships.length === 0 && (
                  <div className="partnership-empty">
                    <Handshake
                      size={28}
                      aria-hidden="true"
                    />
                    <h3>
                      {partnerships.data?.length
                        ? 'Tidak ada mitra yang sesuai'
                        : 'Mulai kemitraan pertama Anda'}
                    </h3>
                    <p>
                      {partnerships.data?.length
                        ? 'Coba kata pencarian, posisi, atau status kemitraan lain.'
                        : 'Temukan produsen atau toko, lalu ajukan kerja sama titip jual.'}
                    </p>
                    <div className="actions">
                      <Link
                        className="button primary"
                        to="/umkm"
                      >
                        Cari Mitra <ArrowRight size={16} />
                      </Link>
                      {Boolean(partnerships.data?.length) && (
                        <button
                          type="button"
                          className="button outline"
                          onClick={() => {
                            setPartnerSearch('');
                            setPositionFilter('all');
                            setParams({ view: 'partners', status: 'all' });
                          }}
                        >
                          Reset Filter
                        </button>
                      )}
                    </div>
                  </div>
                )}
              <BrowseStatus
                error={partnerships.error}
                loading={partnerships.isPending}
                empty={false}
                retry={() => void partnerships.refetch()}
              >
                <div className="partnership-grid">
                  {visiblePartnerships.map((k) => (
                    <PartnershipCard
                      key={k.id}
                      partnership={k}
                    >
                      {k.status === 'negotiating' && (
                        <Notice>
                          Langkah berikutnya: usulkan ketentuan titip jual di bawah, lalu kedua
                          pihak menyetujui versi yang sama untuk mengaktifkan kerja sama.
                        </Notice>
                      )}
                      <details
                        className="cooperation-agreement"
                        open={k.status === 'negotiating' ? true : undefined}
                      >
                        <summary>
                          {k.status === 'negotiating' ? 'Susun Kesepakatan' : 'Kelola Kesepakatan'}{' '}
                          <ArrowRight
                            size={15}
                            aria-hidden="true"
                          />
                        </summary>
                        {k.agreements.map((g) => (
                          <AgreementView
                            g={g}
                            k={k}
                            key={g.id}
                            action={action}
                          />
                        ))}
                        {k.status !== 'ended' && (
                          <details open={k.status === 'negotiating' && k.agreements.length === 0 ? true : undefined}>
                            <summary>
                              {k.agreements.length === 0
                                ? 'Buat usulan kesepakatan'
                                : 'Usulkan versi kesepakatan baru'}
                            </summary>
                            <AgreementProposalForm
                              partnership={k}
                              action={action}
                            />
                          </details>
                        )}
                        {k.status !== 'ended' && (() => {
                          const hasPendingObligation =
                            (k.consigned_quantity ?? 0) > 0 || (k.outstanding_amount ?? 0) > 0;
                          return (
                            <>
                              <button
                                className="button ghost"
                                disabled={Boolean(action.pending) || hasPendingObligation}
                                title={
                                  hasPendingObligation
                                    ? 'Selesaikan stok titipan dan setoran terlebih dahulu'
                                    : undefined
                                }
                                onClick={async () => {
                                  const ok = await confirm({
                                    title: 'Akhiri kemitraan?',
                                    message:
                                      'Kemitraan akan diakhiri dan pengiriman titipan baru dihentikan. Riwayat transaksi tetap tersimpan.',
                                    confirmLabel: 'Akhiri kemitraan',
                                    danger: true,
                                  });
                                  if (ok)
                                    void action.send(
                                      '/partnerships/' + k.id + '/end',
                                      version(k.version),
                                      'Kemitraan diakhiri.',
                                    );
                                }}
                              >
                                Akhiri kemitraan
                              </button>
                              {hasPendingObligation && (
                                <small className="agreement-field-hint">
                                  Lunasi/konfirmasi setoran dan selesaikan stok titipan di toko
                                  terlebih dahulu sebelum mengakhiri kemitraan.
                                </small>
                              )}
                            </>
                          );
                        })()}
                      </details>
                    </PartnershipCard>
                  ))}
                </div>
              </BrowseStatus>
            </section>
          </>
        )}
      </div>
      {confirmDialog}
    </>
  );
}

function ShipmentSpace({ token, accountID }: { token: string; accountID: string }) {
  const [params] = useSearchParams();
  const shipments = usePrivate<Shipment[]>('/shipments', token, accountID);
  const inventory = usePrivate<Inventory>('/inventory/balances', token, accountID);
  const partnerships = usePrivate<Partnership[]>('/partnerships', token, accountID);
  const active =
    partnerships.data?.filter((x) => x.status === 'active' && x.producer_id === x.viewer_id) || [];
  const [selection, setSelection] = useState(params.get('partnership') || '');
  const [shipmentID, setShipmentID] = useState<string | null>(null);
  const selectedShipment = shipments.data?.find((item) => item.id === shipmentID);
  const current = active.find((x) => x.id === selection);
  const selectedPartner = partnerships.data?.find(
    (item) => item.id === selectedShipment?.partnership_id,
  );
  const selectedStock = [
    ...(inventory.data?.incoming ?? []),
    ...(inventory.data?.outgoing ?? []),
    ...(inventory.data?.own ?? []),
  ].find((item) => item.product_id === selectedShipment?.product_id);
  const action = useTradeAction(token);
  return (
    <>
      <WorkspacePageHeading>
        <h1>Pengiriman Konsinyasi</h1>
        <p>Kelola pengiriman batch dan konfirmasi penerimaan barang titipan.</p>
      </WorkspacePageHeading>
      <OperationsSummary
        items={[
          {
            label: 'Dalam perjalanan',
            value: shipments.data?.filter((item) => (item.transit_quantity ?? 0) > 0).length,
            icon: Truck,
            tone: 'orange',
          },
          {
            label: 'Diterima lengkap',
            value: shipments.data?.filter((item) => item.status === 'received').length,
            icon: PackageCheck,
            tone: 'green',
          },
          {
            label: 'Diterima sebagian',
            value: shipments.data?.filter((item) => item.status === 'partially_received').length,
            icon: Boxes,
          },
          { label: 'Total pengiriman', value: shipments.data?.length, icon: FileText },
        ]}
      />
      {action.feedback}
      {(inventory.isError || partnerships.isError) && (
        <Notice error>{message(inventory.error || partnerships.error)}</Notice>
      )}
      <div className="consignment-layout">
        <BrowseStatus
          error={shipments.error}
          loading={shipments.isPending}
          empty={false}
          retry={() => void shipments.refetch()}
        >
          <ConsignmentTable
            title="Daftar Pengiriman Titipan"
            action={
              active.length > 0 ? (
                <ConsignmentForm
                  title="Catat Pengiriman"
                  anchor="kirim-titipan"
                  busy={Boolean(action.pending)}
                  feedback={action.feedback}
                >
                  {' '}
                  <Editor
                    title="Catat pengiriman"
                    action="Konfirmasi kirim"
                    pending={action.pending}
                    submit={(f) =>
                      action.send(
                        '/shipments',
                        {
                          partnership_id: selection,
                          batch_id: text(f, 'batch_id'),
                          quantity: integer(f, 'quantity'),
                        },
                        'Pengiriman dicatat. Barang dalam perjalanan.',
                      )
                    }
                  >
                    <label>
                      Kemitraan aktif
                      <select
                        value={selection}
                        onChange={(e) => setSelection(e.target.value)}
                        required
                      >
                        <option value="">Pilih kemitraan</option>
                        {active.map((k) => (
                          <option
                            value={k.id}
                            key={k.id}
                          >
                            {k.product_name} → {k.retailer_name}
                          </option>
                        ))}
                      </select>
                    </label>
                    <div className="form-grid">
                      <label>
                        Batch
                        <select
                          key={selection}
                          name="batch_id"
                          defaultValue=""
                          required
                        >
                          <option value="">Pilih batch</option>
                          {inventory.data?.own
                            .filter(
                              (b) =>
                                b.product_id === current?.product_id && b.available_quantity > 0,
                            )
                            .map((b) => (
                              <option
                                value={b.id}
                                key={b.id}
                              >
                                {b.lot_code} · {b.available_quantity} {b.unit}
                              </option>
                            ))}
                        </select>
                      </label>
                      <label>
                        Jumlah dikirim
                        <input
                          name="quantity"
                          type="number"
                          min={1}
                          max={1000000}
                          required
                        />
                      </label>
                    </div>
                  </Editor>
                </ConsignmentForm>
              ) : undefined
            }
            columns={['Produk', 'Mitra', 'Batch', 'Dikirim', 'Diterima']}
            selectedID={selectedShipment?.id}
            onSelect={setShipmentID}
            rows={(shipments.data ?? []).map((item) => {
              const partner = partnerships.data?.find(
                (partner) => partner.id === item.partnership_id,
              );
              const peer = partner
                ? item.viewer_id === item.producer_id
                  ? partner.retailer_name
                  : partner.producer_name
                : '—';
              return {
                id: item.id,
                status: item.status ?? '',
                statusLabel: label(item.status),
                search: [item.product_name, item.lot_code, peer].join(' '),
                cells: [
                  <span className="consignment-product">
                    <CatalogImage
                      kind="product"
                      imageID={
                        [
                          ...(inventory.data?.incoming ?? []),
                          ...(inventory.data?.outgoing ?? []),
                          ...(inventory.data?.own ?? []),
                        ].find((stock) => stock.product_id === item.product_id)?.image_id
                      }
                      token={token}
                      fallback={<PackageCheck size={20} />}
                    />
                    <strong>{item.product_name}</strong>
                  </span>,
                  peer,
                  item.lot_code,
                  <span className="consignment-number">
                    {item.quantity} {item.unit}
                  </span>,
                  <span className="consignment-number">
                    {item.received_quantity} {item.unit}
                  </span>,
                ],
              };
            })}
          />
        </BrowseStatus>
        {selectedShipment && (
          <ConsignmentDetail
            title="Detail Pengiriman"
            busy={Boolean(action.pending)}
            onClose={() => setShipmentID(null)}
          >
            {action.feedback}
            <div className="consignment-detail-product">
              <CatalogImage
                kind="product"
                imageID={selectedStock?.image_id}
                token={token}
                className="consignment-detail-photo"
                fallback={
                  <PackageCheck
                    size={30}
                    aria-hidden="true"
                  />
                }
              />
              <div>
                <h3>{selectedShipment.product_name}</h3>
                <p>
                  {selectedShipment.viewer_id === selectedShipment.producer_id
                    ? 'Toko'
                    : 'Produsen'}
                  :{' '}
                  {selectedShipment.viewer_id === selectedShipment.producer_id
                    ? selectedPartner?.retailer_name || '—'
                    : selectedPartner?.producer_name || '—'}
                </p>
                <ConsignmentStatus status={selectedShipment.status ?? ''}>
                  {label(selectedShipment.status)}
                </ConsignmentStatus>
              </div>
            </div>
            <dl className="consignment-request-facts">
              <div>
                <dt>
                  <Boxes
                    size={18}
                    aria-hidden="true"
                  />
                  Batch
                </dt>
                <dd>{selectedShipment.lot_code}</dd>
              </div>
              <div>
                <dt>
                  <CalendarDays
                    size={18}
                    aria-hidden="true"
                  />
                  Tanggal kirim
                </dt>
                <dd>
                  {new Date(selectedShipment.dispatched_at).toLocaleDateString('id-ID', {
                    day: 'numeric',
                    month: 'short',
                    year: 'numeric',
                  })}
                </dd>
              </div>
              <div>
                <dt>
                  <Truck
                    size={18}
                    aria-hidden="true"
                  />
                  Dikirim
                </dt>
                <dd>
                  {selectedShipment.quantity} {selectedShipment.unit}
                </dd>
              </div>
              <div>
                <dt>
                  <PackageCheck
                    size={18}
                    aria-hidden="true"
                  />
                  Diterima
                </dt>
                <dd>
                  {selectedShipment.received_quantity} {selectedShipment.unit}
                </dd>
              </div>
              <div>
                <dt>
                  <Truck
                    size={18}
                    aria-hidden="true"
                  />
                  Dalam perjalanan
                </dt>
                <dd>
                  {selectedShipment.transit_quantity} {selectedShipment.unit}
                </dd>
              </div>
            </dl>
            <div className="consignment-detail-actions">
              {selectedShipment.viewer_id === selectedShipment.retailer_id &&
                Boolean(selectedShipment.transit_quantity) && (
                  <Editor
                    title="Konfirmasi penerimaan fisik"
                    action="Catat penerimaan"
                    pending={action.pending}
                    submit={(fields) =>
                      action.send(
                        '/shipments/' + selectedShipment.id + '/receipts',
                        {
                          expected_version: selectedShipment.version,
                          quantity: integer(fields, 'quantity'),
                        },
                        'Penerimaan tercatat.',
                      )
                    }
                  >
                    <label>
                      Jumlah diterima
                      <input
                        name="quantity"
                        type="number"
                        min={1}
                        max={selectedShipment.transit_quantity}
                        required
                      />
                    </label>
                  </Editor>
                )}
            </div>
          </ConsignmentDetail>
        )}
      </div>
    </>
  );
}

export function TradeWorkspace({
  section,
  token,
  accountID,
}: {
  section: WorkSection;
  token: string;
  accountID: string;
}) {
  if (section === 'opportunities')
    return (
      <PartnershipOpportunities>
        <OwnOpportunities
          token={token}
          accountID={accountID}
          embedded
        />
      </PartnershipOpportunities>
    );
  if (section === 'partnerships')
    return (
      <PartnershipSpace
        token={token}
        accountID={accountID}
      />
    );
  if (section === 'stock')
    return (
      <InventoryWorkspace
        token={token}
        accountID={accountID}
      />
    );
  return (
    <ShipmentSpace
      token={token}
      accountID={accountID}
    />
  );
}
