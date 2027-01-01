import { ArrowLeft, MessageCircle, Scale, Trash2 } from 'lucide-react';
import { categories, formatStorePrice, isStoryImage, pieceCount, type Product } from '../data';

const imageUrl = (p: Product) => p.images?.[0] || '/products/necklace-22.jpg';

export default function CompareView({
  products,
  compareIds,
  loading,
  onRemove,
  onShop,
  waLink,
}: {
  products: Product[];
  compareIds: string[];
  loading: boolean;
  onRemove: (id: string) => void;
  onShop: () => void;
  waLink: (text: string) => string;
}) {
  const selected = compareIds
    .map((id) => products.find((p) => p.id === id))
    .filter((p): p is Product => Boolean(p));
  const isLoading = loading && !products.length;
  const categoryName = (p: Product) =>
    categories.find((c) => c.id === p.category_id)?.name || p.category?.name || 'فضة';
  const weightLabel = (p: Product) =>
    typeof p.weight_g === 'number' && p.weight_g > 0
      ? `${new Intl.NumberFormat('ar-IQ', { maximumFractionDigits: 2 }).format(p.weight_g)} غرام`
      : 'غير محدد';
  const sizeLabel = (p: Product) => (p.size && p.size.trim() ? p.size : 'غير محدد');
  const availabilityLabel = (p: Product) =>
    p.stock_quantity > 0 ? `متوفر، ${pieceCount(p.stock_quantity)}` : 'غير متوفر';
  const rows: { label: string; value: (p: Product) => string }[] = [
    { label: 'السعر', value: (p) => formatStorePrice(p.price_iqd) },
    { label: 'التصنيف', value: categoryName },
    { label: 'الوزن', value: weightLabel },
    { label: 'المقاس', value: sizeLabel },
    { label: 'التوفر', value: availabilityLabel },
  ];
  const compareWidth = selected.length * 340 + Math.max(0, selected.length - 1) * 16;
  const shareMessage =
    'مرحباً AT SILVER، هذه القطع التي أقارنها:\n' +
    selected
      .map(
        (p) => `• ${p.name} — ${categoryName(p)} — ${formatStorePrice(p.price_iqd)}`,
      )
      .join('\n') +
    `\n\nرابط المتجر: ${window.location.origin}/`;

  return (
    <section className="compare-page" aria-labelledby="compare-title">
      <div className="compare-head">
        <h1 id="compare-title">المقارنة</h1>
        {selected.length > 0 && (
          <a
            className="button dark compare-share"
            href={waLink(shareMessage)}
            target="_blank"
            rel="noreferrer"
          >
            <MessageCircle size={17} aria-hidden="true" /> مشاركة المقارنة عبر واتساب
          </a>
        )}
      </div>
      {isLoading ? (
        <div className="empty-state">
          <p role="status">جارٍ تحميل القطع…</p>
        </div>
      ) : selected.length ? (
        <>
          <div
            className="compare-cards"
            style={{
              maxWidth: compareWidth,
              gridTemplateColumns: `repeat(${selected.length}, minmax(0, 1fr))`,
            }}
          >
            {selected.map((p) => (
              <article key={p.id} className="compare-card">
                <div className="compare-card-media">
                  <img
                    className={isStoryImage(imageUrl(p)) ? 'story-fit' : undefined}
                    src={imageUrl(p)}
                    alt={p.name}
                    loading="lazy"
                    width={900}
                    height={1200}
                  />
                </div>
                <div className="compare-card-info">
                  <span className="compare-cat">{categoryName(p)}</span>
                  <h2>{p.name}</h2>
                  <b className="compare-price">{formatStorePrice(p.price_iqd)}</b>
                  <button
                    type="button"
                    className="compare-remove"
                    onClick={() => onRemove(p.id)}
                    aria-label={`إزالة ${p.name} من المقارنة`}
                  >
                    <Trash2 size={15} /> إزالة
                  </button>
                </div>
              </article>
            ))}
          </div>
          <div className="compare-table-wrap" style={{ maxWidth: compareWidth }}>
            <table className="compare-table">
              <thead>
                <tr>
                  <th scope="col">الخاصية</th>
                  {selected.map((p) => (
                    <th key={p.id} scope="col">{p.name}</th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {rows.map((row) => (
                  <tr key={row.label}>
                    <th scope="row">{row.label}</th>
                    {selected.map((p) => (
                      <td key={p.id}>{row.value(p)}</td>
                    ))}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </>
      ) : (
        <div className="compare-empty">
          <Scale size={64} strokeWidth={1.2} aria-hidden="true" />
          <h2>لا توجد قطع للمقارنة بعد</h2>
          <p>أضيفي حتى 3 قطع من بطاقة المنتج أو نافذة المنتج لمقارنتها هنا.</p>
          <button className="button dark" onClick={onShop}>
            تسوقي القطع <ArrowLeft size={16} />
          </button>
        </div>
      )}
    </section>
  );
}
