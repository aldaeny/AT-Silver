import { Album, ArrowLeft } from 'lucide-react';
import ProductCard, { type RatingStat } from './ProductCard';
import { formatCount, type Product } from '../data';
import type { ProductVariant } from '../lib/variants';

export type StoreCollection = {
  id: string;
  title: string;
  description?: string | null;
  slug: string;
  cover_image_url?: string | null;
  sort_order?: number;
};

export type CollectionProductLink = {
  collection_id: string;
  product_id: string;
  sort_order: number;
};

interface CollectionsViewProps {
  collections: StoreCollection[];
  links: CollectionProductLink[];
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

export default function CollectionsView({
  collections,
  links,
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
}: CollectionsViewProps) {
  const groups = collections
    .map((collection) => ({
      ...collection,
      items: links
        .filter((link) => link.collection_id === collection.id)
        .slice()
        .sort((a, b) => a.sort_order - b.sort_order)
        .map((link) => products.find((product) => product.id === link.product_id))
        .filter((product): product is Product => Boolean(product)),
    }))
    .sort((a, b) => (Number(a.sort_order) || 0) - (Number(b.sort_order) || 0));
  const isLoading = loading && !products.length;

  return (
    <section className="favorites-page collections-page" aria-labelledby="collections-title">
      <div className="favorites-head">
        <div>
          <h1 id="collections-title">مجموعات مختارة</h1>
          <p className="gift-lead">تشكيلات مختارة بعناية من قطع المتجر لتناسب مناسباتك وإطلالاتك.</p>
        </div>
      </div>
      {isLoading ? (
        <div className="empty-state">
          <p role="status">جارٍ تحميل المجموعات…</p>
        </div>
      ) : groups.length ? (
        <div className="collections-list">
          {groups.map((group) => (
            <article className="collection-block" key={group.id}>
              {group.cover_image_url ? (
                <div className="collection-cover">
                  <img
                    src={group.cover_image_url}
                    alt={group.title}
                    loading="lazy"
                    decoding="async"
                    width={1200}
                    height={480}
                  />
                </div>
              ) : null}
              <div className="collection-block-head">
                <div>
                  <h2>{group.title}</h2>
                  {group.description ? <p>{group.description}</p> : null}
                </div>
                <span className="collection-count">
                  {group.items.length
                    ? `${formatCount(group.items.length)} ${group.items.length === 1 ? 'قطعة' : 'قطع'}`
                    : 'لا توجد قطع حالياً'}
                </span>
              </div>
              {group.items.length ? (
                <div className="product-grid">
                  {group.items.map((p) => (
                    <ProductCard
                      key={`${group.id}-${p.id}`}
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
                <p className="admin-empty">لم تُضف منتجات إلى هذه المجموعة بعد.</p>
              )}
            </article>
          ))}
        </div>
      ) : (
        <div className="favorites-empty offers-empty collections-empty">
          <Album size={64} strokeWidth={1.2} aria-hidden="true" />
          <h2>لا توجد مجموعات منشورة بعد</h2>
          <p>ستظهر هنا المجموعات التي تختارها إدارة المتجر.</p>
          <button className="button dark" onClick={onShop}>
            تسوقي القطع <ArrowLeft size={16} />
          </button>
        </div>
      )}
    </section>
  );
}
