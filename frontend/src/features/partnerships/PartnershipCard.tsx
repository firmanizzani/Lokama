import { useRef, type ReactNode } from 'react';
import { Link } from 'react-router-dom';
import {
  ArrowRight,
  Boxes,
  ChefHat,
  CircleCheck,
  Coffee,
  Coins,
  FileText,
  MoreVertical,
  Package,
  ShoppingCart,
  Store,
  Tag,
  Truck,
} from 'lucide-react';
import { CatalogImage } from '../../shared/components/Media';
import { money } from '../../shared/lib/api';
import { categoryLabel } from '../../shared/lib/categories';
import { partnerDetailURL } from './PartnershipPages';

export type PartnershipCardData = {
  id: string;
  status: string;
  viewer_id: string;
  producer_id: string;
  retailer_id: string;
  product_name: string;
  producer_name: string;
  retailer_name: string;
  partner_name?: string;
  partner_slug?: string;
  partner_category?: string;
  product_category?: string;
  partner_image_id?: string | null;
  unit?: string;
  consigned_quantity?: number;
  outstanding_amount?: number;
};

export function PartnershipCard({
  partnership: k,
  children,
}: {
  partnership: PartnershipCardData;
  children: ReactNode;
}) {
  const card = useRef<HTMLElement>(null);
  const isProducer = k.producer_id === k.viewer_id;
  const name = k.partner_name || (isProducer ? k.retailer_name : k.producer_name);
  const category = k.partner_category || k.product_category;
  const Portrait = category === 'minuman' ? Coffee : category === 'makanan' ? ChefHat : Store;
  const peerID = isProducer ? k.retailer_id : k.producer_id;
  const status =
    k.status === 'active' ? 'Aktif' : k.status === 'negotiating' ? 'Perlu kesepakatan' : 'Berakhir';
  function showDetails() {
    const details = card.current?.querySelector<HTMLDetailsElement>('.cooperation-agreement');
    if (details) {
      details.open = true;
      details.querySelector('summary')?.focus();
    }
  }
  return (
    <article
      className="partnership-card"
      ref={card}
      aria-label={`Kerja sama dengan ${name}: ${k.product_name}`}
    >
      <header className="partnership-card-header">
        <CatalogImage
          kind="profile"
          imageID={k.partner_image_id}
          className="partnership-portrait"
          alt={`Foto usaha ${name}`}
          fallback={
            <Portrait
              size={30}
              strokeWidth={1.4}
              aria-hidden="true"
            />
          }
        />
        <div className="partnership-identity">
          <h3>{name}</h3>
          <span className="partnership-category">
            <Tag
              size={12}
              aria-hidden="true"
            />
            {categoryLabel(category)}
          </span>
        </div>
        <span
          className="partnership-state"
          data-status={k.status}
        >
          {k.status === 'active' && (
            <CircleCheck
              size={13}
              aria-hidden="true"
            />
          )}
          {status}
        </span>
        <details
          className="partnership-menu"
          onBlur={(event) => {
            if (!event.currentTarget.contains(event.relatedTarget))
              event.currentTarget.open = false;
          }}
          onKeyDown={(event) => {
            if (event.key === 'Escape') {
              event.currentTarget.open = false;
              event.currentTarget.querySelector('summary')?.focus();
            }
          }}
        >
          <summary aria-label={`Menu kerja sama ${name}`}>
            <MoreVertical size={18} />
          </summary>
          <div>
            {k.partner_slug && <Link to={'/umkm/' + k.partner_slug}>Profil mitra</Link>}
            {k.status === 'active' && (
              <Link to={'/app/chat?mitra=' + peerID}>Chat dengan mitra</Link>
            )}
            <Link to="/app/setoran">Lihat setoran</Link>
          </div>
        </details>
      </header>
      <div className="partnership-facts">
        <div>
          <Store
            size={21}
            aria-hidden="true"
          />
          <div>
            <span>Posisi usaha Anda</span>
            <strong className="partnership-role">
              {isProducer ? 'Produsen' : 'Penerima titipan'}
            </strong>
          </div>
        </div>
        <div>
          <Package
            size={21}
            aria-hidden="true"
          />
          <div>
            <span>Produk dalam kemitraan</span>
            <strong>{k.product_name}</strong>
          </div>
        </div>
      </div>
      <dl className="partnership-card-metrics">
        <div>
          <Boxes
            size={23}
            aria-hidden="true"
          />
          <div>
            <dt>Stok di toko</dt>
            <dd>
              {k.consigned_quantity == null
                ? '—'
                : `${new Intl.NumberFormat('id-ID').format(k.consigned_quantity)} ${k.unit || 'unit'}`}
            </dd>
          </div>
        </div>
        <div>
          <Coins
            size={23}
            aria-hidden="true"
          />
          <div>
            <dt>{isProducer ? 'Hak setoran' : 'Kewajiban setoran'}</dt>
            <dd>
              {k.outstanding_amount == null ? '—' : money.format(k.outstanding_amount)}
              <small>
                {k.outstanding_amount == null
                  ? 'Memuat saldo'
                  : k.outstanding_amount > 0
                    ? 'Belum disetor'
                    : 'Tidak tertunda'}
              </small>
            </dd>
          </div>
        </div>
      </dl>
      <div className="partnership-card-actions">
        {k.status === 'active' ? (
          <Link
            className="button primary"
            to={
              isProducer
                ? `/app/konsinyasi/pengiriman?partnership=${k.id}#kirim-titipan`
                : `/app/pasokan?partnership=${k.id}#minta-barang`
            }
          >
            {isProducer ? (
              <Truck
                size={17}
                aria-hidden="true"
              />
            ) : (
              <ShoppingCart
                size={17}
                aria-hidden="true"
              />
            )}
            {isProducer ? 'Kirim Barang' : 'Minta Barang'}
          </Link>
        ) : (
          <button
            type="button"
            className="button primary"
            onClick={showDetails}
          >
            <FileText
              size={17}
              aria-hidden="true"
            />
            {k.status === 'ended' ? 'Lihat Kesepakatan' : 'Lanjutkan Kesepakatan'}
          </button>
        )}
        <Link
          className="button outline"
          to={partnerDetailURL(k.partner_slug || '', k.id)}
        >
          <FileText
            size={17}
            aria-hidden="true"
          />
          Lihat Detail
        </Link>
      </div>
      {children}
      {k.status === 'active' && isProducer && (
        <Link
          className="partnership-request-link"
          to={`/app/pasokan?partnership=${k.id}`}
        >
          Lihat permintaan toko <ArrowRight size={14} />
        </Link>
      )}
    </article>
  );
}
