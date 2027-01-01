import React, { useEffect, useRef, useState } from 'react';
import { Heart, Plus, Scale, X } from 'lucide-react';
import { categories, formatCount, formatIQD, formatStorePrice, isStoryImage, pricesHiddenNow } from '../data';
import type { Product } from '../data';
import { activeVariants, type ProductVariant } from '../lib/variants';
import { prefersReducedMotion } from '../lib/motion';

export type RatingStat = { avg: number; count: number };

export function formatStars(avg: number) {
  const filled = Math.round(avg);
  return '★'.repeat(filled) + '☆'.repeat(5 - filled);
}

export function formatAvg(avg: number) {
  return new Intl.NumberFormat('ar-IQ', { maximumFractionDigits: 1 }).format(avg);
}

/** متغيرات قصّ الصورة: موضعها وتكبيرها لكل منتج، مع أصل التكبير نحو موضع القطعة. */
export function imgFocusStyle(product: Product): React.CSSProperties | undefined {
  if (!product.img_zoom && !product.img_pos) return undefined;
  const pos = product.img_pos || 'center';
  const origin = pos.endsWith('bottom')
    ? '50% 100%'
    : pos.endsWith('top')
      ? '50% 0%'
      : '50% 50%';
  return {
    '--img-pos': pos,
    '--img-zoom': product.img_zoom ?? 1,
    '--img-origin': origin,
  } as React.CSSProperties;
}

interface ProductCardProps {
  product: Product;
  favorite: boolean;
  compared: boolean;
  rating?: RatingStat | null;
  onFav: () => void;
  onCompare: () => void;
  onOpen: () => void;
  onAdd: (variant?: ProductVariant | null) => void;
  showDiscount?: boolean;
  priority?: boolean;
}

export default function ProductCard({
  product: p,
  favorite,
  compared,
  rating,
  onFav,
  onCompare,
  onOpen,
  onAdd,
  showDiscount = false,
  priority = false,
}: ProductCardProps) {
  const cat = categories.find((c) => c.id === p.category_id);
  const imageUrl = (product: Product) => product.images?.[0] || '/products/necklace-22.jpg';
  const altImage = p.images?.[1];
  const discountPercent =
    showDiscount && typeof p.compare_at_iqd === 'number' && p.compare_at_iqd > p.price_iqd
      ? Math.max(1, Math.round((1 - p.price_iqd / p.compare_at_iqd) * 100))
      : 0;
  const favRef = useRef<HTMLButtonElement>(null);
  const addRef = useRef<HTMLButtonElement>(null);
  const mediaRef = useRef<HTMLDivElement>(null);
  const cardRef = useRef<HTMLElement>(null);
  const [pickerOpen, setPickerOpen] = useState(false);
  const variants = activeVariants(p);
  const needsPicker = variants.length > 1;

  useEffect(() => {
    if (!pickerOpen) return;
    const onPointerDown = (event: Event) => {
      const el = cardRef.current;
      if (el && event.target instanceof Node && !el.contains(event.target)) setPickerOpen(false);
    };
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') setPickerOpen(false);
    };
    document.addEventListener('pointerdown', onPointerDown);
    document.addEventListener('keydown', onKeyDown);
    return () => {
      document.removeEventListener('pointerdown', onPointerDown);
      document.removeEventListener('keydown', onKeyDown);
    };
  }, [pickerOpen]);

  // تتبّع مؤشر الفأرة لإضاءة الحافة الداخلية (مستوحى من Magic Card في Magic UI).
  const handleSpotlight = (event: React.PointerEvent<HTMLDivElement>) => {
    if (event.pointerType === 'touch' || prefersReducedMotion()) return;
    const el = mediaRef.current;
    if (!el) return;
    const rect = el.getBoundingClientRect();
    el.style.setProperty('--magic-x', `${event.clientX - rect.left}px`);
    el.style.setProperty('--magic-y', `${event.clientY - rect.top}px`);
  };

  const handleFav = () => {
    if (!prefersReducedMotion() && favRef.current) {
      favRef.current.animate(
        [
          { transform: 'scale(1)' },
          { transform: 'scale(1.32) rotate(-7deg)', offset: 0.45 },
          { transform: 'scale(1)' },
        ],
        { duration: 320, easing: 'cubic-bezier(0.22, 1, 0.36, 1)' },
      );
    }
    onFav();
  };

  const handleAdd = () => {
    if (!prefersReducedMotion() && addRef.current) {
      addRef.current.animate(
        [{ transform: 'scale(1)' }, { transform: 'scale(0.88)' }, { transform: 'scale(1)' }],
        { duration: 240, easing: 'ease-out' },
      );
    }
    if (needsPicker) {
      setPickerOpen((open) => !open);
      return;
    }
    onAdd();
  };

  return (
    <article className="product-card magic-card" ref={cardRef}>
      <div className="product-media" ref={mediaRef} onPointerMove={handleSpotlight}>
        <button className="product-open" onClick={onOpen} aria-label={`عرض تفاصيل ${p.name}`}>
          <img
            className={isStoryImage(imageUrl(p)) ? 'story-fit' : undefined}
            src={imageUrl(p)}
            alt={p.name}
            loading={priority ? 'eager' : 'lazy'}
            decoding="async"
            fetchPriority={priority ? 'high' : 'auto'}
            width={900}
            height={1200}
            style={imgFocusStyle(p)}
          />
          {altImage && (
            <img
              className={`product-alt${isStoryImage(altImage) ? ' story-fit' : ''}`}
              src={altImage}
              alt=""
              loading="lazy"
              decoding="async"
              width={900}
              height={1200}
              style={imgFocusStyle(p)}
            />
          )}
        </button>
        <span className="magic-glow" aria-hidden="true" />
        {p.is_new && <span className="badge-new">جديد</span>}
        {discountPercent > 0 && (
          <span className="badge-discount">خصم {formatCount(discountPercent)}%</span>
        )}
        <button
          ref={favRef}
          className={`fav-btn ${favorite ? 'is-fav' : ''}`}
          aria-pressed={favorite}
          aria-label={favorite ? 'إزالة من المفضلة' : 'إضافة إلى المفضلة'}
          onClick={handleFav}
        >
          <Heart size={18} fill={favorite ? 'currentColor' : 'none'} />
        </button>
        {p.stock_quantity === 0 && <span className="sold-out">نفدت الكمية</span>}
        {p.stock_quantity > 0 && p.stock_quantity <= 3 && (
          <span className="low-stock-badge">بقي {formatCount(p.stock_quantity)} فقط</span>
        )}
        <button
          ref={addRef}
          className="quick-add"
          disabled={!p.stock_quantity}
          onClick={handleAdd}
          aria-haspopup={needsPicker ? 'menu' : undefined}
          aria-expanded={needsPicker ? pickerOpen : undefined}
          aria-label={p.stock_quantity ? `أضيفي ${p.name} إلى الحقيبة` : `${p.name} غير متوفر`}
        >
          <Plus size={19} />
        </button>
        {needsPicker && pickerOpen && (
          <div className="quick-variant-menu" role="menu" aria-label={`خيارات ${p.name}`}>
            <div className="quick-variant-head">
              <span>اختاري الخيار</span>
              <button
                type="button"
                className="quick-variant-close"
                aria-label="إغلاق قائمة الخيارات"
                onClick={() => setPickerOpen(false)}
              >
                <X size={14} />
              </button>
            </div>
            {variants.map((variant) => (
              <button
                key={variant.id}
                type="button"
                role="menuitem"
                className="quick-variant-option"
                disabled={variant.stock_quantity < 1}
                onClick={() => {
                  onAdd(variant);
                  setPickerOpen(false);
                }}
              >
                <span>{variant.label}</span>
                <small>{variant.stock_quantity < 1 ? 'نفد' : 'متوفر'}</small>
              </button>
            ))}
          </div>
        )}
      </div>
      <div className="product-info">
        <span className="product-cat">{cat?.name || 'فضة'}</span>
        <h3 className="product-name"><button onClick={onOpen}>{p.name}</button></h3>
        {rating && rating.count > 0 && (
          <span className="product-rating" aria-label={`متوسط التقييم ${formatAvg(rating.avg)} من ${formatCount(rating.count)} مراجعات`}>
            <span className="stars" aria-hidden="true">{formatStars(rating.avg)}</span>
            <small>{formatAvg(rating.avg)} ({formatCount(rating.count)})</small>
          </span>
        )}
        <div className="product-price">
          {pricesHiddenNow() ? (
            <span className="price-on-request">{formatStorePrice(p.price_iqd)}</span>
          ) : (
            <>
              <span>{formatIQD(p.price_iqd)}</span>
              {p.compare_at_iqd ? <del>{formatIQD(p.compare_at_iqd)}</del> : null}
            </>
          )}
        </div>
        <button
          type="button"
          className={`compare-btn ${compared ? 'is-active' : ''}`}
          aria-pressed={compared}
          onClick={onCompare}
        >
          <Scale size={14} /> {compared ? 'في المقارنة' : 'أضيفي للمقارنة'}
        </button>
      </div>
    </article>
  );
}
