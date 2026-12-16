import { useRef, useState, useEffect } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import { AnimatePresence, motion } from 'motion/react';
import { ArrowLeft, ArrowRight, MapPin, Search, Store } from 'lucide-react';
import { type Business, type Product, api, money } from '../../shared/lib/api';
import { AddedDate } from '../../shared/components/AddedDate';
import { categoryLabel } from '../../shared/lib/categories';
import { CatalogImage } from '../../shared/components/Media';

function directoryItems(items: Business[]) {
  const categories = new Set<string>();
  const first: Business[] = [],
    rest: Business[] = [];
  for (const item of items) {
    const category = item.category ?? 'lainnya';
    (categories.has(category) ? rest : first).push(item);
    categories.add(category);
  }
  return [...first, ...rest].slice(0, 12);
}

export function LandingDirectory() {
  const [products, setProducts] = useState(false);
  const navigate = useNavigate();
  const rail = useRef<HTMLDivElement>(null);
  const [edges, setEdges] = useState({ start: true, end: true });
  const shops = useQuery({
    queryKey: ['discovery', 'landing-businesses'],
    queryFn: ({ signal }) =>
      api<Business[]>('/businesses?limit=20', { signal }).then((r) => directoryItems(r.data)),
  });
  const goods = useQuery({
    queryKey: ['discovery', 'landing-products'],
    enabled: products,
    queryFn: ({ signal }) =>
      api<Product[]>('/products/public?limit=12', { signal }).then((r) => r.data.slice(0, 12)),
  });
  const query = products ? goods : shops;
  const path = products ? '/produk' : '/umkm';
  const label = products ? 'produk' : 'UMKM';
  useEffect(() => {
    const el = rail.current;
    if (!el) return;
    el.scrollLeft = 0;
    const update = () =>
      setEdges({
        start: el.scrollLeft < 2,
        end: el.scrollLeft + el.clientWidth >= el.scrollWidth - 2,
      });
    const observer = new ResizeObserver(update);
    observer.observe(el);
    el.addEventListener('scroll', update);
    update();
    return () => {
      observer.disconnect();
      el.removeEventListener('scroll', update);
    };
  }, [products, query.data]);
  function move(direction: number) {
    const el = rail.current;
    if (el?.children[1])
      el.scrollBy({
        left:
          direction *
          (el.children[1].getBoundingClientRect().left -
            el.children[0].getBoundingClientRect().left),
      });
  }
  return (
    <motion.section
      id="jelajahi"
      className="container front-section front-directory"
      aria-label="Direktori usaha dan produk"
      initial={{ opacity: 0, y: 26 }}
      whileInView={{ opacity: 1, y: 0 }}
      viewport={{ once: true, amount: 0.18, margin: '0px 0px -60px 0px' }}
      transition={{ duration: 0.6, ease: [0.22, 1, 0.36, 1] }}
    >
      <div className="front-heading">
        <h2>Jelajahi UMKM dan produk lokal</h2>
        <Link
          className="front-link"
          to={path}
        >
          Lihat semua {label} <ArrowRight size={16} />
        </Link>
      </div>
      <div className="front-toolbar">
        <div className="front-switch">
          {['UMKM', 'Produk'].map((name, i) => (
            <button
              key={name}
              type="button"
              aria-pressed={products === Boolean(i)}
              onClick={() => setProducts(Boolean(i))}
            >
              {name}
            </button>
          ))}
        </div>
        <form
          role="search"
          onSubmit={(e) => {
            e.preventDefault();
            const term = String(new FormData(e.currentTarget).get('q') || '').trim();
            navigate(term ? path + '?' + new URLSearchParams({ q: term }) : path);
          }}
        >
          <Search size={18} />
          <input
            key={path}
            name="q"
            type="search"
            aria-label={'Cari ' + label}
            placeholder={products ? 'Cari produk lokal' : 'Cari nama usaha atau kota'}
            maxLength={100}
          />
          <button type="submit">
            <Search
              size={15}
              aria-hidden="true"
            />
            Cari
          </button>
        </form>
        <div className="front-arrows">
          <button
            type="button"
            aria-label="Geser ke kiri"
            disabled={!query.data?.length || edges.start}
            onClick={() => move(-1)}
          >
            <ArrowLeft size={18} />
          </button>
          <button
            type="button"
            aria-label="Geser ke kanan"
            disabled={!query.data?.length || edges.end}
            onClick={() => move(1)}
          >
            <ArrowRight size={18} />
          </button>
        </div>
      </div>
      {query.isPending ? (
        <div
          className="front-rail"
          role="status"
          aria-label="Memuat direktori"
        >
          {[1, 2, 3, 4].map((i) => (
            <div
              className="front-photo"
              key={i}
            />
          ))}
        </div>
      ) : query.isError ? (
        <p role="alert">
          Direktori belum bisa dimuat.{' '}
          <button
            className="front-link"
            onClick={() => void query.refetch()}
          >
            Coba lagi
          </button>
        </p>
      ) : !query.data.length ? (
        <p>Belum ada {label} yang ditampilkan.</p>
      ) : (
        <AnimatePresence mode="wait">
          <motion.div
            key={path}
            className="front-rail"
            ref={rail}
            initial={{ opacity: 0, y: 12 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -8 }}
            transition={{ duration: 0.28, ease: 'easeOut' }}
          >
            {query.data.map((item) => {
              const shop = 'slug' in item;
              const price =
                !shop && item.public_price != null ? money.format(item.public_price) : null;
              return (
                <Link
                  key={shop ? item.slug : item.id}
                  to={
                    shop
                      ? '/umkm/' + item.slug
                      : '/produk?' +
                        new URLSearchParams({
                          q: item.name,
                          ...(item.business_slug ? { business: item.business_slug } : {}),
                        })
                  }
                >
                  <CatalogImage
                    kind={shop ? 'profile' : 'product'}
                    className="front-photo"
                    imageID={item.image_id}
                    imageURL={item.image_url}
                    alt={item.name}
                    illustrationLabel
                    fallback={<Store size={36} />}
                  />
                  <div>
                    <small>
                      {shop ? categoryLabel(item.category) : (price ?? categoryLabel(item.category))}
                    </small>
                    <h3>{item.name}</h3>
                    <p>
                      {shop ? <MapPin size={14} /> : <Store size={14} />}
                      {shop ? item.city : item.business_name}
                    </p>
                    <AddedDate value={item.created_at} />
                  </div>
                </Link>
              );
            })}
          </motion.div>
        </AnimatePresence>
      )}
      <div className="front-paths">
        {products ? (
          <div>
            Punya produk?{' '}
            <Link
              className="front-link"
              to="/umkm?position=retailer"
            >
              Cari toko penerima titipan <ArrowRight size={15} />
            </Link>
          </div>
        ) : (
          <div>
            Punya toko?{' '}
            <Link
              className="front-link"
              to="/umkm?position=producer"
            >
              Cari produsen <ArrowRight size={15} />
            </Link>
          </div>
        )}
      </div>
    </motion.section>
  );
}
