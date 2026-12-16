import { type FormEvent, useMemo, useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import {
  ArrowDown,
  ArrowLeft,
  ArrowRight,
  ArrowUp,
  ArrowUpDown,
  BarChart3,
  Calculator,
  ChevronDown,
  FileSearch,
  FileText,
  Handshake,
  Info,
  Layers,
  MapPin,
  MessageCircle,
  Search,
  Store,
  Users,
} from 'lucide-react';
import { Link } from 'react-router-dom';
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
  image_url?: string | null;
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
            <span>Harga per unit</span>
            <div className="exp-pub-input-unit is-prefix">
              <span aria-hidden="true">Rp</span>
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
            </div>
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

const expansionCacheKey = 'lokama:expansion:plans:v1';
const expansionCacheTTL = 5 * 60 * 1000;

function readExpansionCache(): { data: PublicPlan[]; updatedAt: number } | undefined {
  try {
    const raw = sessionStorage.getItem(expansionCacheKey);
    if (!raw) return undefined;
    const parsed = JSON.parse(raw) as { data?: PublicPlan[]; updatedAt?: number };
    if (
      !Array.isArray(parsed?.data) ||
      typeof parsed.updatedAt !== 'number' ||
      Date.now() - parsed.updatedAt > expansionCacheTTL
    ) {
      return undefined;
    }
    return { data: parsed.data, updatedAt: parsed.updatedAt };
  } catch {
    return undefined;
  }
}

export function ExpansionPublic() {
  const [view, setView] = useState<ExpansionTabID>('plans');
  const [queryText, setQueryText] = useState('');
  const [selectedCategory, setSelectedCategory] = useState('');
  const [selectedCity, setSelectedCity] = useState('');
  const [sortOrder, setSortOrder] = useState<'' | 'newest' | 'oldest' | 'name'>('');
  const [page, setPage] = useState(1);

  const cachedPlans = useMemo(() => readExpansionCache(), []);
  const plans = useQuery({
    queryKey: ['discovery', 'expansion'],
    queryFn: async ({ signal }) => {
      const res = await api<PublicPlan[]>('/expansion/plans', { signal });
      try {
        sessionStorage.setItem(
          expansionCacheKey,
          JSON.stringify({ data: res.data, updatedAt: Date.now() }),
        );
      } catch {
        // Ignore storage quota errors in restricted browsing contexts.
      }
      return res.data;
    },
    initialData: cachedPlans?.data,
    initialDataUpdatedAt: cachedPlans?.updatedAt,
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
    const list = allPlans.filter((plan) => {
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
    const stamp = (plan: PublicPlan) => {
      const value = plan.published_at || plan.created_at;
      const ms = value ? Date.parse(value) : 0;
      return Number.isFinite(ms) ? ms : 0;
    };
    return [...list].sort((a, b) => {
      if (sortOrder === 'name') return a.title.localeCompare(b.title, 'id');
      if (sortOrder === 'oldest')
        return stamp(a) - stamp(b) || a.title.localeCompare(b.title, 'id');
      return stamp(b) - stamp(a) || a.title.localeCompare(b.title, 'id');
    });
  }, [allPlans, queryText, selectedCategory, selectedCity, sortOrder]);

  const totalPages = Math.max(1, Math.ceil(filteredPlans.length / PLANS_PER_PAGE));
  const safePage = Math.min(page, totalPages);
  const startIndex = (safePage - 1) * PLANS_PER_PAGE;
  const visiblePlans = filteredPlans.slice(startIndex, startIndex + PLANS_PER_PAGE);
  const hasActiveFilters = Boolean(
    queryText.trim() || selectedCategory || selectedCity || sortOrder,
  );

  function resetFilters() {
    setQueryText('');
    setSelectedCategory('');
    setSelectedCity('');
    setSortOrder('');
    setPage(1);
  }

  const tabsBar = (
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
  );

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
      </header>

      {view !== 'plans' && <div className="exp-pub-subbar">{tabsBar}</div>}

      {view === 'plans' && (
        <div
          className="exp-pub-plans"
          role="tabpanel"
        >
          <form
            className="exp-pub-toolbar"
            onSubmit={(e) => {
              e.preventDefault();
              setPage(1);
            }}
            role="search"
            aria-label="Cari rencana ekspansi"
          >
            <div className="exp-pub-search">
              <label>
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
              <button
                className="button primary exp-pub-search-btn"
                type="submit"
              >
                <Search
                  size={15}
                  aria-hidden="true"
                />
                Cari
              </button>
            </div>

            <div className="exp-pub-filter-row">
              {tabsBar}

              <div className="exp-pub-selects">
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
                  <ChevronDown
                    size={15}
                    aria-hidden="true"
                  />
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
                  <ChevronDown
                    size={15}
                    aria-hidden="true"
                  />
                </label>

                <label className="exp-pub-select">
                  <ArrowUpDown
                    size={16}
                    aria-hidden="true"
                  />
                  <span className="sr-only">Urutkan rencana ekspansi</span>
                  <select
                    value={sortOrder}
                    onChange={(e) => {
                      setSortOrder(e.target.value as '' | 'newest' | 'oldest' | 'name');
                      setPage(1);
                    }}
                  >
                    <option value="">Urutkan</option>
                    <option value="newest">Terbaru</option>
                    <option value="oldest">Terlama</option>
                    <option value="name">A–Z</option>
                  </select>
                  <ChevronDown
                    size={15}
                    aria-hidden="true"
                  />
                </label>
              </div>
            </div>
          </form>

          <BrowseStatus
            error={plans.error}
            loading={plans.isPending}
            empty={false}
            retry={() => void plans.refetch()}
          >
            {allPlans.length === 0 ? (
              <div className="exp-pub-empty">
                <p>Belum ada rencana simulasi yang diterbitkan saat ini.</p>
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
                            imageURL={plan.image_url}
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
