import { useEffect, useState } from 'react';
import {
  X, Minus, Plus, ShoppingBag, Heart, MessageCircle, Share2, ShieldCheck, Truck,
} from 'lucide-react';
import {
  categories, formatCount, formatIQD, pieceCount, type Product,
} from '../data';

const imageUrl = (p: Product) => p.images?.[0] || '/products/necklace-22.jpg';

export default function ProductModal({
  product: p,
  products,
  onSelect,
  onClose,
  onAdd,
  favorite,
  onFav,
  waLink,
}: {
  product: Product;
  products: Product[];
  onSelect: (p: Product) => void;
  onClose: () => void;
  onAdd: (p: Product, q?: number) => void;
  favorite: boolean;
  onFav: () => void;
  waLink: (s: string) => string;
}) {
  const [qty, setQty] = useState(1);
  const [zoom, setZoom] = useState(false);
  const [photo, setPhoto] = useState(0);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [onClose]);

  const category = categories.find((c) => c.id === p.category_id);
  const images = p.images?.length ? p.images : [imageUrl(p)];
  const related = products
    .filter((x) => x.category_id === p.category_id && x.id !== p.id)
    .sort(
      (a, b) =>
        Number(b.stock_quantity > 0) - Number(a.stock_quantity > 0) ||
        Number(b.is_featured) - Number(a.is_featured),
    )
    .slice(0, 4);

  return (
    <div className="modal-scrim" onMouseDown={onClose} role="presentation">
      <div
        className="product-modal"
        role="dialog"
        aria-modal="true"
        aria-labelledby="product-title"
        onMouseDown={(e) => e.stopPropagation()}
      >
        <button className="modal-close icon-btn" onClick={onClose} aria-label="إغلاق"><X size={20} /></button>
        <div className="modal-gallery">
          <button
            type="button"
            className={`modal-photo ${zoom ? 'is-zoomed' : ''}`}
            onClick={() => setZoom((z) => !z)}
            aria-label={zoom ? 'تصغير الصورة' : 'تكبير الصورة'}
          >
            <img src={images[photo] || imageUrl(p)} alt={p.name} width={900} height={1200} />
            <span className="zoom-hint">{zoom ? 'اضغطي للتصغير' : 'اضغطي للتكبير'}</span>
          </button>
          {images.length > 1 && (
            <div className="gallery-thumbs">
              {images.map((img, i) => (
                <button
                  type="button"
                  key={img + i}
                  className={photo === i ? 'is-active' : ''}
                  aria-label={`الصورة ${formatCount(i + 1)}`}
                  aria-pressed={photo === i}
                  onClick={() => {
                    setPhoto(i);
                    setZoom(false);
                  }}
                >
                  <img src={img} alt="" width={900} height={1200} />
                </button>
              ))}
            </div>
          )}
        </div>
        <div className="modal-info" data-lenis-prevent>
          <span className="modal-cat">{category?.name || 'فضة'}</span>
          <h2 id="product-title">{p.name}</h2>
          <div className="modal-price">
            <span>{formatIQD(p.price_iqd)}</span>
            {p.compare_at_iqd ? <del>{formatIQD(p.compare_at_iqd)}</del> : null}
          </div>
          <p className="modal-desc">{p.description}</p>
          <dl className="specs">
            <div><dt>المعدن</dt><dd>فضة إسترلينية 925</dd></div>
            <div><dt>المنشأ</dt><dd>{p.origin_verified ? 'إيطاليا، موثق' : 'غير موثق'}</dd></div>
            {typeof p.weight_g === 'number' && p.weight_g > 0 && (
              <div>
                <dt>الوزن</dt>
                <dd>
                  {new Intl.NumberFormat('ar-IQ', { maximumFractionDigits: 2 }).format(p.weight_g)} غرام
                </dd>
              </div>
            )}
            {p.size && p.size.trim() ? (
              <div><dt>المقاس</dt><dd>{p.size}</dd></div>
            ) : null}
            <div><dt>التوفر</dt><dd>{p.stock_quantity > 0 ? `متوفر، ${pieceCount(p.stock_quantity)}` : 'غير متوفر'}</dd></div>
            <div><dt>الرمز</dt><dd dir="ltr">{p.sku}</dd></div>
          </dl>
          <div className="modal-buy">
            <div className="qty-control qty-large">
              <button aria-label="تقليل الكمية" onClick={() => setQty(Math.max(1, qty - 1))}><Minus size={16} /></button>
              <span>{formatCount(qty)}</span>
              <button
                aria-label="زيادة الكمية"
                onClick={() => setQty(Math.min(p.stock_quantity, qty + 1))}
                disabled={qty >= p.stock_quantity}
              >
                <Plus size={16} />
              </button>
            </div>
            <button className="button dark" disabled={!p.stock_quantity} onClick={() => onAdd(p, qty)}>
              أضيفي إلى الحقيبة <ShoppingBag size={17} />
            </button>
            <button
              className={`favorite-btn ${favorite ? 'is-fav' : ''}`}
              aria-pressed={favorite}
              aria-label={favorite ? 'إزالة من المفضلة' : 'إضافة إلى المفضلة'}
              onClick={onFav}
            >
              <Heart size={20} fill={favorite ? 'currentColor' : 'none'} />
            </button>
          </div>
          <div className="modal-links">
            <a
              href={waLink(`مرحباً AT SILVER، أود الاستفسار عن ${p.name} (${p.sku}).`)}
              target="_blank"
              rel="noreferrer"
            >
              <MessageCircle size={17} /> استفسار عبر واتساب
            </a>
            <button
              onClick={async () => {
                try {
                  if (navigator.share) {
                    await navigator.share({ title: p.name, text: p.description, url: window.location.href });
                  } else {
                    await navigator.clipboard.writeText(window.location.href);
                  }
                } catch {
                  /* closed share sheet */
                }
              }}
            >
              <Share2 size={16} /> مشاركة
            </button>
          </div>
          <div className="product-promise">
            <span><ShieldCheck size={16} /> فضة 925</span>
            <span><Truck size={16} /> توصيل داخل العراق</span>
          </div>
          {related.length > 0 && (
            <div className="related">
              <h3>قد يعجبك أيضاً</h3>
              <div className="related-row">
                {related.map((r) => (
                  <button
                    key={r.id}
                    className="related-item"
                    onClick={() => onSelect(r)}
                    aria-label={`عرض ${r.name}`}
                  >
                    <img src={imageUrl(r)} alt="" loading="lazy" width={900} height={1200} />
                    <span>{r.name}</span>
                    <b>{formatIQD(r.price_iqd)}</b>
                  </button>
                ))}
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
