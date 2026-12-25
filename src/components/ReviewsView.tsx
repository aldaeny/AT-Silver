import { useMemo, useState } from 'react';
import { ArrowLeft, MessageSquare } from 'lucide-react';
import { formatCount, type Product } from '../data';
import { formatAvg, formatStars } from './ProductCard';

export type SiteReview = {
  id: string;
  product_id: string;
  rating: number;
  comment: string;
  admin_reply?: string | null;
  created_at: string;
};

const STAR_FILTERS = [
  { value: 0, label: 'الكل' },
  { value: 5, label: '5 نجوم' },
  { value: 4, label: '4 نجوم' },
  { value: 3, label: '3 نجوم' },
  { value: 2, label: 'نجمتان' },
  { value: 1, label: 'نجمة واحدة' },
] as const;

interface ReviewsViewProps {
  reviews: SiteReview[];
  products: Product[];
  loading: boolean;
  onOpen: (product: Product) => void;
  onShop: () => void;
}

export default function ReviewsView({
  reviews,
  products,
  loading,
  onOpen,
  onShop,
}: ReviewsViewProps) {
  const [starFilter, setStarFilter] = useState(0);
  const [search, setSearch] = useState('');

  const published = useMemo(() => {
    const byId = new Map(products.map((p) => [p.id, p]));
    return reviews
      .map((review) => {
        const product = byId.get(review.product_id);
        return product ? { ...review, product } : null;
      })
      .filter((review): review is SiteReview & { product: Product } => Boolean(review))
      .sort((a, b) => new Date(b.created_at).getTime() - new Date(a.created_at).getTime());
  }, [reviews, products]);

  const average = useMemo(() => {
    if (!published.length) return 0;
    return (
      published.reduce((sum, review) => sum + (Number(review.rating) || 0), 0) / published.length
    );
  }, [published]);

  const query = search.trim().toLowerCase();
  const shown = published
    .filter((review) => !starFilter || Number(review.rating) === starFilter)
    .filter((review) => {
      if (!query) return true;
      return (
        review.product.name.toLowerCase().includes(query) ||
        String(review.comment || '').toLowerCase().includes(query) ||
        String(review.admin_reply || '').toLowerCase().includes(query)
      );
    });

  return (
    <section className="favorites-page reviews-page" aria-labelledby="reviews-page-title">
      <div className="favorites-head">
        <div>
          <h1 id="reviews-page-title">آراء العميلات</h1>
          {!loading && published.length > 0 && (
            <p className="reviews-summary" aria-live="polite">
              <span className="stars" aria-hidden="true">
                {formatStars(average)}
              </span>
              <span>متوسط التقييم {formatAvg(average)} من 5</span>
              <span>عدد الآراء: {formatCount(published.length)}</span>
            </p>
          )}
        </div>
      </div>
      {loading ? (
        <div className="empty-state">
          <p role="status">جارٍ تحميل الآراء…</p>
        </div>
      ) : !published.length ? (
        <div className="favorites-empty reviews-empty">
          <MessageSquare size={64} strokeWidth={1.2} aria-hidden="true" />
          <h2>لا توجد آراء منشورة بعد</h2>
          <p>ستظهر هنا آراء العميلات عن القطع المنشورة بعد نشرها.</p>
          <button className="button dark" onClick={onShop}>
            تسوقي القطع <ArrowLeft size={16} />
          </button>
        </div>
      ) : (
        <>
          <div className="reviews-tools">
            <input
              type="search"
              aria-label="البحث في الآراء"
              placeholder="ابحث باسم القطعة أو نص التعليق"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
            />
            <button
              type="button"
              className="order-view order-gov-clear"
              onClick={() => setSearch('')}
              disabled={!search}
            >
              مسح البحث
            </button>
          </div>
          <div
            className="account-order-filters reviews-filters"
            role="group"
            aria-label="تصفية الآراء حسب النجوم"
          >
            {STAR_FILTERS.map((filter) => (
              <button
                key={filter.value}
                type="button"
                className={starFilter === filter.value ? 'is-active' : ''}
                aria-pressed={starFilter === filter.value}
                onClick={() => setStarFilter(filter.value)}
              >
                {filter.label}
              </button>
            ))}
          </div>
          {shown.length ? (
            <div className="reviews-grid">
              {shown.map((review) => (
                <article className="review-card" key={review.id}>
                  <button
                    type="button"
                    className="review-card-product review-card-product-link"
                    onClick={() => onOpen(review.product)}
                  >
                    {review.product.name}
                  </button>
                  <span
                    className="stars"
                    aria-label={`تقييم ${formatCount(Number(review.rating))} من 5`}
                  >
                    {formatStars(Number(review.rating))}
                  </span>
                  {review.comment?.trim() ? (
                    <p className="review-card-text">{review.comment.trim()}</p>
                  ) : null}
                  {review.admin_reply?.trim() ? (
                    <div className="modal-review-reply">
                      <b>رد المتجر</b>
                      <p>{review.admin_reply.trim()}</p>
                    </div>
                  ) : null}
                </article>
              ))}
            </div>
          ) : (
            <div className="empty-state">
              <p role="status">
                {query ? 'لا توجد آراء مطابقة.' : 'لا توجد آراء بهذا التقييم.'}
              </p>
            </div>
          )}
        </>
      )}
    </section>
  );
}
