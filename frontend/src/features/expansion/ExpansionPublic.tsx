import { type FormEvent, useMemo, useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import {
  ArrowDown,
  ArrowLeft,
  ArrowRight,
  ArrowUp,
  BarChart3,
  Calculator,
  FileSearch,
  FileText,
  Handshake,
  Info,
  Layers,
  MapPin,
  MessageCircle,
  Plus,
  Search,
  Store,
  Users,
} from 'lucide-react';
import { Link } from 'react-router-dom';
import { useAccount, useSession } from '../auth/session';
import { api, money } from '../../shared/lib/api';
import { AddedDate } from '../../shared/components/AddedDate';
import { fallbackCategories, useCategories } from '../../shared/lib/categories';
import { BusinessPhoto } from '../../shared/components/BusinessPhoto';
import { BrowseStatus } from '../../shared/components/BrowseStatus';
import './expansion-public.css';

type PublicPlan = {
  id: string;
  title: string;
  public_summary: string;
  funding_need: number;
  business_name: string;
  image_id?: string | null;
  city: string;
  category?: string;
  published_at?: string;
  created_at?: string;
  mode: 'simulation';
};

const expansionTabs = [
  { id: 'plans', label: 'Rencana Ekspansi', Icon: FileText },
  { id: 'projection', label: 'Simulasi Omzet', Icon: Calculator },
  { id: 'partners', label: 'Cara Berpartisipasi', Icon: Users },
] as const;

type ExpansionTabID = (typeof expansionTabs)[number]['id'];

const percentFormatter = new Intl.NumberFormat('id-ID', {
  minimumFractionDigits: 1,
  maximumFractionDigits: 1,
});

const PLANS_PER_PAGE = 20;

function ExpansionRevenueSimulation() {
  const [currentInput, setCurrentInput] = useState('1000');
  const [targetInput, setTargetInput] = useState('1500');
  const [priceInput, setPriceInput] = useState('10000');
  const [result, setResult] = useState<{ current: number; target: number }>({
    current: 10_000_000,
    target: 15_000_000,
  });

  function calculate(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const currentUnits = Math.max(0, Number(currentInput) || 0);
    const targetUnits = Math.max(0, Number(targetInput) || 0);
    const unitPrice = Math.max(0, Number(priceInput) || 0);
    setResult({
      current: currentUnits * unitPrice,
      target: targetUnits * unitPrice,
    });
  }

  const diff = result.target - result.current;
  const pctChange =
    result.current > 0 ? (diff / result.current) * 100 : result.target > 0 ? 100 : 0;
  const maxRevenue = Math.max(result.current, result.target, 1);
  const currentBarHeight =
    result.current === 0 ? 8 : Math.max(18, Math.round((result.current / maxRevenue) * 100));
  const targetBarHeight =
    result.target === 0 ? 8 : Math.max(18, Math.round((result.target / maxRevenue) * 100));
  const changeTone = diff > 0 ? 'positive' : diff < 0 ? 'negative' : 'neutral';

  return (
    <div className="exp-pub-sim">
      <form
        className="exp-pub-panel exp-pub-sim-form"
        onSubmit={calculate}
      >
        <div className="exp-pub-panel-head">
          <span
            className="exp-pub-head-icon"
            aria-hidden="true"
          >
            <Calculator
              size={20}
              aria-hidden="true"
            />
          </span>
          <div>
            <h2>Simulasi Omzet Bulanan</h2>
            <p>Hitung perkiraan omzet dari asumsi penjualan yang Anda masukkan.</p>
          </div>
        </div>

        <p
          className="exp-pub-sim-note"
          id="exp-sim-assumptions"
        >
          Nilai awal adalah asumsi yang dapat Anda ubah, bukan data penjualan toko. Perhitungan ini
          menggunakan unit terjual × harga jual, tanpa memperhitungkan biaya atau laba.
        </p>
        <div
          className="exp-pub-sim-fields"
          aria-describedby="exp-sim-assumptions"
        >
          <label className="exp-pub-field">
            <span>Unit terjual saat ini</span>
            <div className="exp-pub-input-unit">
              <input
                name="current"
                type="number"
                min={0}
                max={1000000}
                placeholder="Contoh: 1.000"
                value={currentInput}
                onChange={(e) => setCurrentInput(e.target.value)}
                required
              />
              <span aria-hidden="true">unit</span>
            </div>
          </label>

          <label className="exp-pub-field">
            <span>Target unit terjual</span>
            <div className="exp-pub-input-unit">
              <input
                name="target"
                type="number"
                min={0}
                max={1000000}
                placeholder="Contoh: 1.500"
                value={targetInput}
                onChange={(e) => setTargetInput(e.target.value)}
                required
              />
              <span aria-hidden="true">unit</span>
            </div>
          </label>

          <label className="exp-pub-field">
            <span>Harga jual per unit (Rp)</span>
            <input
              name="price"
              type="number"
              min={0}
              max={1000000000}
              placeholder="Contoh: 10.000"
              value={priceInput}
              onChange={(e) => setPriceInput(e.target.value)}
              required
            />
          </label>
        </div>

        <div className="exp-pub-sim-actions">
          <button
            className="button primary exp-pub-sim-submit"
            type="submit"
          >
            <Calculator
              size={18}
              aria-hidden="true"
            />
            Hitung Proyeksi
          </button>
        </div>
      </form>

      <section
        className="exp-pub-panel exp-pub-sim-result"
        aria-live="polite"
        aria-labelledby="exp-sim-result-title"
      >
        <div className="exp-pub-panel-head">
          <span
            className="exp-pub-head-icon"
            aria-hidden="true"
          >
            <BarChart3 size={20} />
          </span>
          <div>
            <h2 id="exp-sim-result-title">Hasil Simulasi</h2>
          </div>
        </div>

        <div className="exp-pub-sim-body">
          <div
            className="exp-pub-chart"
            role="img"
            aria-label={`Perbandingan omzet saat ini ${money.format(result.current)} dengan target omzet ${money.format(result.target)}`}
          >
            <div className="exp-pub-bar-group">
              <strong className="exp-pub-bar-value">{money.format(result.current)}</strong>
              <div className="exp-pub-bar-track">
                <div
                  className="exp-pub-bar exp-pub-bar-current"
                  style={{ height: `${currentBarHeight}%` }}
                />
              </div>
              <span className="exp-pub-bar-label">Omzet Saat Ini</span>
            </div>

            <div className="exp-pub-bar-group">
              <strong className="exp-pub-bar-value is-target">{money.format(result.target)}</strong>
              <div className="exp-pub-bar-track">
                <div
                  className="exp-pub-bar exp-pub-bar-target"
                  style={{ height: `${targetBarHeight}%` }}
                />
              </div>
              <span className="exp-pub-bar-label">Target Omzet</span>
            </div>
          </div>

          <dl className="exp-pub-summary">
            <div>
              <dt>Omzet saat ini</dt>
              <dd>{money.format(result.current)}</dd>
            </div>
            <div>
              <dt>Target omzet</dt>
              <dd className="is-primary">{money.format(result.target)}</dd>
            </div>
            <div>
              <dt>Selisih omzet</dt>
              <dd>
                {diff < 0 ? '−' : ''}
                {money.format(Math.abs(diff))}
              </dd>
            </div>
            <div>
              <dt>Perubahan omzet</dt>
              <dd>
                <span className={`exp-pub-delta is-${changeTone}`}>
                  {diff > 0 && (
                    <ArrowUp
                      size={13}
                      aria-hidden="true"
                    />
                  )}
                  {diff < 0 && (
                    <ArrowDown
                      size={13}
                      aria-hidden="true"
                    />
                  )}
                  {diff > 0 ? '+' : diff < 0 ? '−' : ''}
                  {percentFormatter.format(Math.abs(pctChange))}%
                </span>
              </dd>
            </div>
          </dl>
        </div>
      </section>
    </div>
  );
}

function ExpansionPartnersPanel({ onBrowse }: { onBrowse: () => void }) {
  return (
    <div className="exp-pub-panel exp-pub-partners">
      <div className="exp-pub-partners-lead">
        <img
          className="exp-pub-partners-photo"
          src="/images/lokama-investor-discussion.png"
          width={760}
          height={504}
          loading="lazy"
          alt="Pemilik UMKM berdiskusi mengenai rencana ekspansi usaha bersama calon mitra modal."
        />
        <div className="exp-pub-partners-copy">
          <h2>Jajaki Peluang Ekspansi Bersama UMKM</h2>
          <p>
            Pelajari rencana pengembangan usaha, ajukan minat, dan berdiskusi langsung dengan
            pemilik UMKM dalam mode simulasi.
          </p>
          <button
            className="button primary"
            type="button"
            onClick={onBrowse}
          >
            Jelajahi Rencana{' '}
            <ArrowRight
              size={16}
              aria-hidden="true"
            />
          </button>
        </div>
      </div>

      <div className="exp-pub-partners-guide">
        <h3>Cara Melakukan Penjajakan</h3>
        <ol className="exp-pub-steps">
          <li className="exp-pub-step">
            <span
              className="exp-pub-step-icon"
              aria-hidden="true"
            >
              <FileSearch size={21} />
            </span>
            <div>
              <h4>Pilih Rencana</h4>
              <p>Pelajari rencana ekspansi yang menarik.</p>
            </div>
          </li>
          <li
            className="exp-pub-step-arrow"
            aria-hidden="true"
          >
            <ArrowRight size={20} />
          </li>
          <li className="exp-pub-step">
            <span
              className="exp-pub-step-icon"
              aria-hidden="true"
            >
              <Handshake size={21} />
            </span>
            <div>
              <h4>Ajukan Minat</h4>
              <p>Sampaikan minat kepada pemilik usaha.</p>
            </div>
          </li>
          <li
            className="exp-pub-step-arrow"
            aria-hidden="true"
          >
            <ArrowRight size={20} />
          </li>
          <li className="exp-pub-step">
            <span
              className="exp-pub-step-icon"
              aria-hidden="true"
            >
              <MessageCircle size={21} />
            </span>
            <div>
              <h4>Mulai Diskusi</h4>
              <p>Diskusikan rencana dan akses laporan sesuai izin.</p>
            </div>
          </li>
        </ol>
      </div>
    </div>
  );
}

export function ExpansionPublic() {
  const { session, loading: sessionLoading } = useSession();
  const account = useAccount();
  const primaryAction = !session
    ? {
        label: 'Susun Rencana',
        to: '/masuk?' + new URLSearchParams({ next: '/app/ekspansi' }),
        Icon: Plus,
      }
    : account.data?.role === 'business_manager'
      ? {
          label: 'Susun Rencana',
          to: account.data.business ? '/app/ekspansi' : '/onboarding',
          Icon: Plus,
        }
      : account.data?.role === 'capital_partner'
        ? { label: 'Ruang Investor', to: '/mitra-modal', Icon: MessageCircle }
        : account.data?.role === 'admin'
          ? { label: 'Kelola Ekspansi', to: '/admin/ekspansi', Icon: FileSearch }
          : null;
  const [view, setView] = useState<ExpansionTabID>('plans');
  const [queryText, setQueryText] = useState('');
  const [selectedCategory, setSelectedCategory] = useState('');
  const [selectedCity, setSelectedCity] = useState('');
  const [page, setPage] = useState(1);

  const plans = useQuery({
    queryKey: ['discovery', 'expansion'],
    queryFn: ({ signal }) => api<PublicPlan[]>('/expansion/plans', { signal }).then((r) => r.data),
  });
  const categoriesQuery = useCategories();
  const categories = categoriesQuery.data?.length ? categoriesQuery.data : fallbackCategories;

  const categoryLabels = useMemo(() => {
    const map = new Map<string, string>();
    for (const item of categories) map.set(item.code, item.label);
    return map;
  }, [categories]);

  const allPlans = plans.data ?? [];

  const cities = useMemo(() => {
    const unique = new Set<string>();
    for (const plan of allPlans) {
      const city = plan.city?.trim();
      if (city) unique.add(city);
    }
    return Array.from(unique).sort((a, b) => a.localeCompare(b, 'id'));
  }, [allPlans]);

  const filteredPlans = useMemo(() => {
    const q = queryText.trim().toLowerCase();
    return allPlans.filter((plan) => {
      if (selectedCategory && (plan.category || '') !== selectedCategory) return false;
      if (selectedCity && plan.city.trim() !== selectedCity) return false;
      if (!q) return true;
      return (
        plan.title.toLowerCase().includes(q) ||
        plan.public_summary.toLowerCase().includes(q) ||
        plan.business_name.toLowerCase().includes(q) ||
        plan.city.toLowerCase().includes(q)
      );
    });
  }, [allPlans, queryText, selectedCategory, selectedCity]);

  const totalPages = Math.max(1, Math.ceil(filteredPlans.length / PLANS_PER_PAGE));
  const safePage = Math.min(page, totalPages);
  const startIndex = (safePage - 1) * PLANS_PER_PAGE;
  const visiblePlans = filteredPlans.slice(startIndex, startIndex + PLANS_PER_PAGE);
  const hasActiveFilters = Boolean(queryText.trim() || selectedCategory || selectedCity);

  function resetFilters() {
    setQueryText('');
    setSelectedCategory('');
    setSelectedCity('');
    setPage(1);
  }

  return (
    <section className="container section exp-pub">
      <header className="exp-pub-head">
        <div>
          <h1>Peluang Ekspansi</h1>
          <p>
            Jelajahi rencana pengembangan UMKM dan jajaki peluang kemitraan modal dalam mode
            simulasi.
          </p>
        </div>
        {!sessionLoading && primaryAction && (
          <Link
            className="button primary exp-pub-create"
            to={primaryAction.to}
          >
            <primaryAction.Icon
              size={16}
              aria-hidden="true"
            />
            <span>{primaryAction.label}</span>
          </Link>
        )}
      </header>

      <div className="exp-pub-subbar">
        <div
          className="exp-pub-tabs"
          role="tablist"
          aria-label="Bagian peluang ekspansi"
        >
          {expansionTabs.map(({ id, label, Icon }) => {
            const active = view === id;
            return (
              <button
                key={id}
                type="button"
                role="tab"
                aria-selected={active}
                className={active ? 'exp-pub-tab is-active' : 'exp-pub-tab'}
                onClick={() => setView(id)}
              >
                <Icon
                  size={16}
                  aria-hidden="true"
                />
                <span>{label}</span>
              </button>
            );
          })}
        </div>

        <div
          className="exp-pub-notice"
          role="note"
        >
          <Info
            size={15}
            aria-hidden="true"
          />
          <span>Mode simulasi, tanpa transaksi investasi nyata.</span>
        </div>
      </div>

      {view === 'plans' && (
        <div
          className="exp-pub-plans"
          role="tabpanel"
        >
          <div className="exp-pub-toolbar">
            <label className="exp-pub-search">
              <Search
                size={16}
                aria-hidden="true"
              />
              <span className="sr-only">Cari rencana ekspansi</span>
              <input
                type="search"
                value={queryText}
                onChange={(e) => {
                  setQueryText(e.target.value);
                  setPage(1);
                }}
                placeholder="Cari rencana ekspansi (mis. etalase, dapur, kapasitas)..."
              />
            </label>

            <label className="exp-pub-select">
              <Layers
                size={16}
                aria-hidden="true"
              />
              <span className="sr-only">Filter kategori</span>
              <select
                value={selectedCategory}
                onChange={(e) => {
                  setSelectedCategory(e.target.value);
                  setPage(1);
                }}
              >
                <option value="">Semua Kategori</option>
                {categories.map((item) => (
                  <option
                    key={item.code}
                    value={item.code}
                  >
                    {item.label}
                  </option>
                ))}
              </select>
            </label>

            <label className="exp-pub-select">
              <MapPin
                size={16}
                aria-hidden="true"
              />
              <span className="sr-only">Filter kota</span>
              <select
                value={selectedCity}
                onChange={(e) => {
                  setSelectedCity(e.target.value);
                  setPage(1);
                }}
              >
                <option value="">Semua Kota</option>
                {cities.map((city) => (
                  <option
                    key={city}
                    value={city}
                  >
                    {city}
                  </option>
                ))}
              </select>
            </label>
          </div>

          <BrowseStatus
            error={plans.error}
            loading={plans.isPending}
            empty={false}
            retry={() => void plans.refetch()}
          >
            {allPlans.length === 0 ? (
              <div className="exp-pub-empty">
                <p>Belum ada rencana simulasi yang diterbitkan saat ini.</p>
                <Link
                  className="button primary"
                  to={primaryAction?.to ?? '/masuk'}
                >
                  {primaryAction?.label ?? 'Masuk ke Akun'}
                </Link>
              </div>
            ) : filteredPlans.length === 0 ? (
              <div className="exp-pub-empty">
                <p>Tidak ada rencana ekspansi yang sesuai dengan pencarian atau filter Anda.</p>
                {hasActiveFilters && (
                  <button
                    type="button"
                    className="button outline"
                    onClick={resetFilters}
                  >
                    Reset Filter
                  </button>
                )}
              </div>
            ) : (
              <>
                <div className="exp-pub-grid">
                  {visiblePlans.map((plan) => {
                    const categoryLabel = plan.category
                      ? categoryLabels.get(plan.category) || plan.category
                      : '';
                    return (
                      <article
                        key={plan.id}
                        className="exp-pub-card"
                      >
                        <div className="exp-pub-card-media">
                          <BusinessPhoto
                            name={plan.business_name}
                            imageID={plan.image_id}
                          />
                          <span className="exp-pub-badge">Rencana Simulasi</span>
                        </div>

                        <div className="exp-pub-card-body">
                          <div className="exp-pub-card-top">
                            {categoryLabel && (
                              <span className="exp-pub-cat-tag">{categoryLabel}</span>
                            )}
                            <AddedDate
                              value={plan.published_at || plan.created_at}
                              compact
                            />
                          </div>

                          <h2 className="exp-pub-card-title">
                            <Link to={'/ekspansi/' + plan.id}>{plan.title}</Link>
                          </h2>

                          <div className="exp-pub-card-meta">
                            <span>
                              <Store
                                size={14}
                                aria-hidden="true"
                              />
                              <span>{plan.business_name}</span>
                            </span>
                            <span>
                              <MapPin
                                size={14}
                                aria-hidden="true"
                              />
                              <span>{plan.city}</span>
                            </span>
                          </div>

                          <p className="exp-pub-card-summary">{plan.public_summary}</p>

                          <div className="exp-pub-card-foot">
                            <div className="exp-pub-card-fund">
                              <span>Kebutuhan modal</span>
                              <strong>{money.format(plan.funding_need)}</strong>
                            </div>
                            <Link
                              className="exp-pub-card-go"
                              to={'/ekspansi/' + plan.id}
                              aria-label={`Lihat rencana ${plan.title}`}
                            >
                              <span>Lihat Rencana</span>
                              <ArrowRight
                                size={16}
                                aria-hidden="true"
                              />
                            </Link>
                          </div>
                        </div>
                      </article>
                    );
                  })}
                </div>

                {totalPages > 1 && (
                  <nav
                    className="exp-pub-pagination"
                    aria-label="Navigasi halaman rencana ekspansi"
                  >
                    {safePage > 1 && (
                      <button
                        type="button"
                        className="button outline exp-pub-page-btn"
                        onClick={() => setPage(safePage - 1)}
                      >
                        <ArrowLeft
                          size={16}
                          aria-hidden="true"
                        />
                        <span>Halaman sebelumnya</span>
                      </button>
                    )}
                    {safePage < totalPages && (
                      <button
                        type="button"
                        className="button outline exp-pub-page-btn"
                        onClick={() => setPage(safePage + 1)}
                      >
                        <span>Halaman berikutnya</span>
                        <ArrowRight
                          size={16}
                          aria-hidden="true"
                        />
                      </button>
                    )}
                  </nav>
                )}
              </>
            )}
          </BrowseStatus>
        </div>
      )}

      {view === 'projection' && (
        <div role="tabpanel">
          <ExpansionRevenueSimulation />
        </div>
      )}

      {view === 'partners' && (
        <div role="tabpanel">
          <ExpansionPartnersPanel onBrowse={() => setView('plans')} />
        </div>
      )}
    </section>
  );
}
