import { useState } from 'react';
import { ArrowLeft, Gift } from 'lucide-react';
import ProductCard, { type RatingStat } from './ProductCard';
import { formatCount, type Product } from '../data';
import type { ProductVariant } from '../lib/variants';

interface GiftFinderViewProps {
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

const occasions: { id: string; label: string; categories: string[] | null }[] = [
  { id: 'engagement', label: 'خطوبة أو زواج', categories: ['rings', 'sets'] },
  { id: 'eid', label: 'العيد', categories: ['sets', 'necklaces'] },
  { id: 'graduation', label: 'التخرج', categories: ['necklaces', 'bracelets'] },
  { id: 'birthday', label: 'عيد ميلاد', categories: null },
  { id: 'none', label: 'بدون مناسبة', categories: null },
];

const budgets: { id: string; label: string; test: (price: number) => boolean }[] = [
  { id: 'any', label: 'أي ميزانية', test: () => true },
  { id: 'under75', label: 'حتى 75 ألف', test: (price) => price <= 75000 },
  { id: '75-125', label: '75–125 ألف', test: (price) => price > 75000 && price <= 125000 },
  { id: '125-200', label: '125–200 ألف', test: (price) => price > 125000 && price <= 200000 },
  { id: 'over200', label: 'أكثر من 200 ألف', test: (price) => price > 200000 },
];

export default function GiftFinderView({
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
}: GiftFinderViewProps) {
  const [occasion, setOccasion] = useState(occasions[occasions.length - 1].id);
  const [budget, setBudget] = useState(budgets[0].id);
  const activeOccasion = occasions.find((o) => o.id === occasion) || occasions[occasions.length - 1];
  const activeBudget = budgets.find((b) => b.id === budget) || budgets[0];
  const items = products.filter(
    (p) =>
      (!activeOccasion.categories || activeOccasion.categories.includes(p.category_id)) &&
      activeBudget.test(p.price_iqd),
  );
  const isLoading = loading && !products.length;

  return (
    <section className="favorites-page offers-page gift-page" aria-labelledby="gift-title">
      <div className="favorites-head">
        <div>
          <h1 id="gift-title">هدية بمناسبة</h1>
          <p className="gift-lead">اختاري المناسبة والميزانية ونعرض لك القطع المناسبة من مجموعتنا.</p>
        </div>
      </div>
      <div className="gift-filters">
        <div className="gift-filter-group">
          <span className="gift-filter-label">المناسبة</span>
          <div className="gift-options" role="group" aria-label="اختيار المناسبة">
            {occasions.map((option) => (
              <button
                key={option.id}
                type="button"
                className={occasion === option.id ? 'is-active' : ''}
                aria-pressed={occasion === option.id}
                onClick={() => setOccasion(option.id)}
              >
                {option.label}
              </button>
            ))}
          </div>
        </div>
        <div className="gift-filter-group">
          <span className="gift-filter-label">الميزانية</span>
          <div className="gift-options" role="group" aria-label="اختيار الميزانية">
            {budgets.map((option) => (
              <button
                key={option.id}
                type="button"
                className={budget === option.id ? 'is-active' : ''}
                aria-pressed={budget === option.id}
                onClick={() => setBudget(option.id)}
              >
                {option.label}
              </button>
            ))}
          </div>
        </div>
      </div>
      <p className="favorites-count" aria-live="polite">
        {isLoading
          ? 'جارٍ تحميل القطع…'
          : `${formatCount(items.length)} ${items.length === 1 ? 'قطعة مناسبة' : 'قطع مناسبة'}`}
      </p>
      {isLoading ? (
        <div className="empty-state">
          <p role="status">جارٍ تحميل القطع…</p>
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
        <div className="favorites-empty offers-empty">
          <Gift size={64} strokeWidth={1.2} aria-hidden="true" />
          <h2>لا توجد قطع مناسبة لهذه الميزانية</h2>
          <p>جرّبي ميزانية أخرى أو تصفّحي كل القطع.</p>
          <button className="button dark" onClick={onShop}>
            تسوقي القطع <ArrowLeft size={16} />
          </button>
        </div>
      )}
    </section>
  );
}
