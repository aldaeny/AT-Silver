import { ArrowLeft, Sparkles } from 'lucide-react';
import ProductCard, { type RatingStat } from './ProductCard';
import { formatCount, type Product } from '../data';
import type { ProductVariant } from '../lib/variants';

interface NewArrivalsViewProps {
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

export default function NewArrivalsView({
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
}: NewArrivalsViewProps) {
  const items = products
    .filter((p) => p.is_new)
    .slice()
    .sort((a, b) => new Date(b.created_at || 0).getTime() - new Date(a.created_at || 0).getTime());
  const isLoading = loading && !products.length;

  return (
    <section className="favorites-page offers-page newest-page" aria-labelledby="newest-title">
      <div className="favorites-head">
        <div>
          <h1 id="newest-title">وصل حديثاً</h1>
          <p className="favorites-count" aria-live="polite">
            {isLoading
              ? 'جارٍ تحميل القطع الجديدة…'
              : `${formatCount(items.length)} ${items.length === 1 ? 'قطعة جديدة' : 'قطع جديدة'}`}
          </p>
        </div>
      </div>
      {isLoading ? (
        <div className="empty-state">
          <p role="status">جارٍ تحميل القطع الجديدة…</p>
        </div>
      ) : items.length ? (
        <div className="product-grid">
          {items.map((p) => (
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
            />
          ))}
        </div>
      ) : (
        <div className="favorites-empty offers-empty newest-empty">
          <Sparkles size={64} strokeWidth={1.2} aria-hidden="true" />
          <h2>لا توجد قطع جديدة حالياً</h2>
          <p>ستظهر هنا آخر القطع التي أضيفت إلى المتجر.</p>
          <button className="button dark" onClick={onShop}>
            تسوقي القطع <ArrowLeft size={16} />
          </button>
        </div>
      )}
    </section>
  );
}
