import { ArrowLeft, Tag } from 'lucide-react';
import ProductCard, { type RatingStat } from './ProductCard';
import { formatCount, type Product } from '../data';
import type { ProductVariant } from '../lib/variants';

interface OffersViewProps {
  products: Product[];
  favorites: string[];
  compareIds: string[];
  ratings: Map<string, RatingStat>;
  loading: boolean;
  onFav: (id: string) => void;
  onOpen: (product: Product) => void;
  onAdd: (product: Product, qty?: number, variant?: ProductVariant | null) => void;
  onCompare: (id: string) => void;
  onShop: () => void;
}

export default function OffersView({
  products,
  favorites,
  compareIds,
  ratings,
  loading,
  onFav,
  onOpen,
  onAdd,
  onCompare,
  onShop,
}: OffersViewProps) {
  const offers = products.filter(
    (p) => typeof p.compare_at_iqd === 'number' && p.compare_at_iqd > p.price_iqd,
  );
  const isLoading = loading && !products.length;

  return (
    <section className="favorites-page offers-page" aria-labelledby="offers-title">
      <div className="favorites-head">
        <div>
          <h1 id="offers-title">العروض</h1>
          <p className="favorites-count" aria-live="polite">
            {isLoading
              ? 'جارٍ تحميل العروض…'
              : `${formatCount(offers.length)} ${offers.length === 1 ? 'قطعة مخفضة' : 'قطع مخفضة'}`}
          </p>
        </div>
      </div>
      {isLoading ? (
        <div className="empty-state">
          <p role="status">جارٍ تحميل العروض…</p>
        </div>
      ) : offers.length ? (
        <div className="product-grid">
          {offers.map((p) => (
            <ProductCard
              key={p.id}
              product={p}
              favorite={favorites.includes(p.id)}
              compared={compareIds.includes(p.id)}
              rating={ratings.get(p.id) || null}
              onFav={() => onFav(p.id)}
              onCompare={() => onCompare(p.id)}
              onOpen={() => onOpen(p)}
              onAdd={(variant) => onAdd(p, 1, variant)}
              showDiscount
            />
          ))}
        </div>
      ) : (
        <div className="favorites-empty offers-empty">
          <Tag size={64} strokeWidth={1.2} aria-hidden="true" />
          <h2>لا توجد عروض حالياً</h2>
          <p>ستظهر هنا القطع المخفضة عند إضافتها من لوحة الإدارة.</p>
          <button className="button dark" onClick={onShop}>
            تسوقي القطع <ArrowLeft size={16} />
          </button>
        </div>
      )}
    </section>
  );
}
