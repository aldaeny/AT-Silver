import { ArrowLeft, Trophy } from 'lucide-react';
import ProductCard, { type RatingStat } from './ProductCard';
import { formatCount, type Product } from '../data';
import type { ProductVariant } from '../lib/variants';

interface BestSellersViewProps {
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

export default function BestSellersView({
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
}: BestSellersViewProps) {
  const isLoading = loading && !products.length;
  const countLabel =
    products.length === 1 ? 'قطعة واحدة' : `${formatCount(products.length)} قطع`;

  return (
    <section
      className="favorites-page offers-page best-sellers-page"
      aria-labelledby="best-sellers-title"
    >
      <div className="favorites-head">
        <div>
          <h1 id="best-sellers-title">الأكثر مبيعاً</h1>
          <p className="favorites-count" aria-live="polite">
            {isLoading ? 'جارٍ تحميل الأكثر مبيعاً…' : countLabel}
          </p>
        </div>
      </div>
      {isLoading ? (
        <div className="empty-state">
          <p role="status">جارٍ تحميل الأكثر مبيعاً…</p>
        </div>
      ) : products.length ? (
        <div className="product-grid">
          {products.map((p) => (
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
        <div className="favorites-empty offers-empty best-sellers-empty">
          <Trophy size={64} strokeWidth={1.2} aria-hidden="true" />
          <h2>لا توجد مبيعات كافية بعد</h2>
          <p>ستظهر هنا القطع الأكثر طلباً بعد تسجيل الطلبات المؤكدة والمكتملة.</p>
          <button className="button dark" onClick={onShop}>
            تسوقي القطع <ArrowLeft size={16} />
          </button>
        </div>
      )}
    </section>
  );
}
