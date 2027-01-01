import { useEffect, useRef, useState, type FormEvent } from 'react';
import {
  X, Minus, Plus, ShoppingBag, Heart, MessageCircle, Share2, ShieldCheck, Truck,
  Bell, CheckCircle2, Scale, Star, Maximize2, Ruler,
} from 'lucide-react';
import {
  categories, formatCount, formatIQD, formatStorePrice, isStoryImage, pieceCount, pricesHiddenNow, type Product,
} from '../data';
import { supabase } from '../lib/supabase';
import { isIraqiPhone, normalizeIraqiPhone } from '../lib/commerce.js';
import { activeVariants, type ProductVariant } from '../lib/variants';
import { formatStars, formatAvg, imgFocusStyle, type RatingStat } from './ProductCard';
import { useFocusTrap } from '../hooks/useFocusTrap';

const imageUrl = (p: Product) => p.images?.[0] || '/products/necklace-22.jpg';

type ProductReviewItem = {
  id: string;
  rating: number;
  comment: string;
  admin_reply: string | null;
  created_at: string;
};

export default function ProductModal({
  product: p,
  products,
  onSelect,
  onClose,
  onAdd,
  favorite,
  onFav,
  compared,
  onCompare,
  waLink,
  rating,
  openAlertBox,
  onSizeGuide,
  onCare,
}: {
  product: Product;
  products: Product[];
  onSelect: (p: Product) => void;
  onClose: () => void;
  onAdd: (p: Product, q?: number, variant?: ProductVariant | null) => void;
  favorite: boolean;
  onFav: () => void;
  compared: boolean;
  onCompare: () => void;
  waLink: (s: string) => string;
  rating?: RatingStat | null;
  openAlertBox?: boolean;
  onSizeGuide: () => void;
  onCare: () => void;
}) {
  const [qty, setQty] = useState(1);
  const [variantId, setVariantId] = useState<string | null>(null);
  const [variantAlertFor, setVariantAlertFor] = useState<string | null>(null);
  const [variantAlertPhone, setVariantAlertPhone] = useState('');
  const [variantAlertLoading, setVariantAlertLoading] = useState(false);
  const [variantAlertError, setVariantAlertError] = useState('');
  const [variantAlertDone, setVariantAlertDone] = useState<string[]>([]);
  const [zoom, setZoom] = useState(false);
  const [photo, setPhoto] = useState(0);
  const [alertPhone, setAlertPhone] = useState('');
  const [alertLoading, setAlertLoading] = useState(false);
  const [alertDone, setAlertDone] = useState(false);
  const [alertError, setAlertError] = useState('');
  const [reviewStars, setReviewStars] = useState(0);
  const [reviewComment, setReviewComment] = useState('');
  const [reviewOrder, setReviewOrder] = useState('');
  const [reviewPhone, setReviewPhone] = useState('');
  const [reviewLoading, setReviewLoading] = useState(false);
  const [reviewDone, setReviewDone] = useState(false);
  const [reviewError, setReviewError] = useState('');
  const [productReviews, setProductReviews] = useState<ProductReviewItem[]>([]);
  const [fullscreen, setFullscreen] = useState(false);
  const swipeStart = useRef<number | null>(null);
  const modalRef = useRef<HTMLDivElement>(null);
  const fullscreenRef = useRef<HTMLDivElement>(null);
  const category = categories.find((c) => c.id === p.category_id);
  const images = p.images?.length ? p.images : [imageUrl(p)];
  const variants = activeVariants(p);
  const outOfStockVariants = variants.filter((variant) => variant.stock_quantity < 1);
  const selectedVariant = variants.find((variant) => variant.id === variantId) || null;
  const needsVariant = variants.length > 0;
  const effectivePrice = selectedVariant?.price_iqd ?? p.price_iqd;
  const effectiveStock = selectedVariant ? selectedVariant.stock_quantity : p.stock_quantity;

  useFocusTrap(true, modalRef, onClose, '.modal-close');
  useFocusTrap(fullscreen, fullscreenRef, () => setFullscreen(false), '.photo-full-close');

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (fullscreen && (e.key === 'ArrowLeft' || e.key === 'ArrowRight') && images.length > 1) {
        e.preventDefault();
        setPhoto((i) => (e.key === 'ArrowLeft' ? (i + 1) % images.length : (i - 1 + images.length) % images.length));
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [fullscreen, images.length]);

  useEffect(() => {
    if (!openAlertBox) return;
    const box = document.getElementById(`stock-alert-${p.id}`);
    if (!box) return;
    box.scrollIntoView({ block: 'nearest', behavior: 'smooth' });
    const input = box.querySelector('input');
    input?.focus({ preventScroll: true });
  }, [openAlertBox, p.id]);

  useEffect(() => {
    setProductReviews([]);
    if (!supabase) return;
    let alive = true;
    supabase
      .from('product_reviews')
      .select('id, rating, comment, admin_reply, created_at')
      .eq('product_id', p.id)
      .eq('is_visible', true)
      .order('created_at', { ascending: false })
      .then(({ data }) => {
        if (alive && data) setProductReviews(data as ProductReviewItem[]);
      });
    return () => {
      alive = false;
    };
  }, [p.id]);

  useEffect(() => {
    const script = document.createElement('script');
    script.type = 'application/ld+json';
    script.id = 'product-structured-data';
    const productUrl = `${window.location.origin}/?product=${encodeURIComponent(p.slug)}`;
    const data: Record<string, unknown> = {
      '@context': 'https://schema.org',
      '@type': 'Product',
      name: p.name,
      sku: p.sku,
      description: p.description,
      image: [new URL(imageUrl(p), window.location.origin).href],
      category: category?.name,
      brand: { '@type': 'Brand', name: 'AT SILVER' },
      url: productUrl,
    };
    if (!pricesHiddenNow()) {
      data.offers = {
        '@type': 'Offer',
        priceCurrency: 'IQD',
        price: p.price_iqd,
        availability: p.stock_quantity > 0 ? 'https://schema.org/InStock' : 'https://schema.org/OutOfStock',
        url: productUrl,
      };
    }
    script.textContent = JSON.stringify(data);
    document.getElementById('product-structured-data')?.remove();
    document.head.appendChild(script);
    return () => script.remove();
  }, [p.id, p.slug, p.name, p.description, p.sku, p.price_iqd, p.stock_quantity, category?.name]);

  const related = products
    .filter((x) => x.category_id === p.category_id && x.id !== p.id)
    .sort(
      (a, b) =>
        Number(b.stock_quantity > 0) - Number(a.stock_quantity > 0) ||
        Number(b.is_featured) - Number(a.is_featured),
    )
    .slice(0, 4);
  const pairings = products
    .filter(
      (x) =>
        x.id !== p.id &&
        x.category_id !== p.category_id &&
        x.stock_quantity > 0 &&
        Math.abs(x.price_iqd - p.price_iqd) <= p.price_iqd * 0.4,
    )
    .sort(
      (a, b) =>
        Number(b.is_featured) - Number(a.is_featured) ||
        Math.abs(a.price_iqd - p.price_iqd) - Math.abs(b.price_iqd - p.price_iqd),
    )
    .slice(0, 4);

  const submitVariantAlert = async (e: FormEvent, variant: ProductVariant) => {
    e.preventDefault();
    if (variantAlertLoading) return;
    const cleanPhone = normalizeIraqiPhone(variantAlertPhone);
    if (!isIraqiPhone(cleanPhone)) {
      setVariantAlertError('أدخلي رقم هاتف عراقي صحيح يبدأ بـ 07.');
      return;
    }
    if (!supabase) {
      setVariantAlertError('إشعار التوفر يحتاج إعداد Supabase.');
      return;
    }
    setVariantAlertLoading(true);
    setVariantAlertError('');
    try {
      const { error } = await supabase.from('stock_alerts').insert({
        product_id: p.id,
        phone: cleanPhone,
        variant_label: variant.label,
      });
      if (error && error.code !== '23505') {
        setVariantAlertError(error.message || 'تعذر حفظ الطلب. حاولي مرة أخرى.');
        return;
      }
      setVariantAlertDone((list) => [...list, variant.label]);
      setVariantAlertFor(null);
      setVariantAlertPhone('');
    } catch (err) {
      setVariantAlertError(err instanceof Error ? err.message : 'تعذر حفظ الطلب. حاولي مرة أخرى.');
    } finally {
      setVariantAlertLoading(false);
    }
  };

  const submitStockAlert = async (e: FormEvent) => {
    e.preventDefault();
    if (alertLoading) return;
    const cleanPhone = normalizeIraqiPhone(alertPhone);
    if (!isIraqiPhone(cleanPhone)) {
      setAlertError('أدخلي رقم هاتف عراقي صحيح يبدأ بـ 07.');
      return;
    }
    if (!supabase) {
      setAlertError('إشعار التوفر يحتاج إعداد Supabase.');
      return;
    }
    setAlertLoading(true);
    setAlertError('');
    try {
      const { error } = await supabase.from('stock_alerts').insert({
        product_id: p.id,
        phone: cleanPhone,
      });
      if (error) {
        if (error.code === '23505') {
          setAlertDone(true);
          return;
        }
        setAlertError(error.message || 'تعذر حفظ الطلب. حاولي مرة أخرى.');
        return;
      }
      setAlertDone(true);
    } catch (err) {
      setAlertError(err instanceof Error ? err.message : 'تعذر حفظ الطلب. حاولي مرة أخرى.');
    } finally {
      setAlertLoading(false);
    }
  };

  const submitReview = async (e: FormEvent) => {
    e.preventDefault();
    if (reviewLoading) return;
    if (!reviewStars) {
      setReviewError('اختاري عدد النجوم أولاً.');
      return;
    }
    const cleanNumber = reviewOrder.trim();
    const cleanPhone = normalizeIraqiPhone(reviewPhone);
    if (!cleanNumber) {
      setReviewError('أدخلي رقم الطلب.');
      return;
    }
    if (!isIraqiPhone(cleanPhone)) {
      setReviewError('أدخلي رقم هاتف عراقي صحيح يبدأ بـ 07.');
      return;
    }
    if (!supabase) {
      setReviewError('التقييم يحتاج إعداد Supabase.');
      return;
    }
    setReviewLoading(true);
    setReviewError('');
    try {
      const { error } = await supabase.rpc('submit_product_review', {
        p_order_number: cleanNumber,
        p_phone: cleanPhone,
        p_product_id: p.id,
        p_rating: reviewStars,
        p_comment: reviewComment.trim(),
      });
      if (error) {
        setReviewError(error.message || 'تعذر حفظ التقييم. حاولي مرة أخرى.');
        return;
      }
      setReviewDone(true);
    } catch (err) {
      setReviewError(err instanceof Error ? err.message : 'تعذر حفظ التقييم. حاولي مرة أخرى.');
    } finally {
      setReviewLoading(false);
    }
  };

  const shareUrl = `${window.location.origin}/?product=${encodeURIComponent(p.slug)}`;
  const shareWhatsAppText =
    `شوفي هذه القطعة من AT SILVER: ${p.name} — ` +
    (pricesHiddenNow() ? 'السعر عند الطلب' : formatIQD(p.price_iqd)) +
    `\n${shareUrl}`;

  return (
    <div className="modal-scrim" ref={modalRef} onMouseDown={onClose} role="presentation">
      <div
        className="product-modal"
        role="dialog"
        aria-modal="true"
        aria-hidden={fullscreen || undefined}
        aria-labelledby="product-title"
        onMouseDown={(e) => e.stopPropagation()}
      >
        <button className="modal-close icon-btn" onClick={onClose} aria-label="إغلاق"><X size={20} /></button>
        <div className="modal-gallery">
          <button
            type="button"
            className={`modal-photo ${zoom ? 'is-zoomed' : ''}`}
            onClick={() => setZoom((z) => !z)}
            onPointerDown={(e) => {
              swipeStart.current = e.clientX;
            }}
            onPointerUp={(e) => {
              if (swipeStart.current === null || images.length < 2) return;
              const dx = e.clientX - swipeStart.current;
              swipeStart.current = null;
              if (Math.abs(dx) < 44) return;
              setPhoto((i) => (dx < 0 ? (i + 1) % images.length : (i - 1 + images.length) % images.length));
              setZoom(false);
            }}
            onPointerCancel={() => {
              swipeStart.current = null;
            }}
            style={{ touchAction: 'pan-y' }}
            aria-label={zoom ? 'تصغير الصورة' : 'تكبير الصورة'}
          >
            <img
              key={photo}
              className={isStoryImage(images[photo] || imageUrl(p)) ? 'story-fit' : undefined}
              src={images[photo] || imageUrl(p)}
              alt={p.name}
              decoding="async"
              width={900}
              height={1200}
              style={imgFocusStyle(p)}
            />
            <span className="zoom-hint">{zoom ? 'اضغطي للتصغير' : 'اضغطي للتكبير'}</span>
            {images.length > 1 && (
              <span className="swipe-hint" aria-hidden="true">
                اسحبي لتبديل الصور ({formatCount(photo + 1)}/{formatCount(images.length)})
              </span>
            )}
          </button>
          <button
            type="button"
            className="fullscreen-btn"
            aria-label="عرض الصورة بملء الشاشة"
            onClick={() => setFullscreen(true)}
          >
            <Maximize2 size={17} />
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
                  <img
                    className={isStoryImage(img) ? 'story-fit' : undefined}
                    src={img}
                    alt=""
                    loading="lazy"
                    decoding="async"
                    width={900}
                    height={1200}
                    style={imgFocusStyle(p)}
                  />
                </button>
              ))}
            </div>
          )}
        </div>
        <div className="modal-info" data-lenis-prevent>
          <span className="modal-cat">{category?.name || 'فضة'}</span>
          <h2 id="product-title">{p.name}</h2>
          {rating && rating.count > 0 && (
            <p className="modal-rating" aria-label={`متوسط التقييم ${formatAvg(rating.avg)} من ${formatCount(rating.count)} مراجعات`}>
              <span className="stars" aria-hidden="true">{formatStars(rating.avg)}</span>
              <small>
                {formatAvg(rating.avg)} ({formatCount(rating.count)} مراجعات)
              </small>
            </p>
          )}
          <div className="modal-price">
            {pricesHiddenNow() ? (
              <span className="price-on-request">{formatStorePrice(effectivePrice)}</span>
            ) : (
              <>
                <span>{formatIQD(effectivePrice)}</span>
                {p.compare_at_iqd ? <del>{formatIQD(p.compare_at_iqd)}</del> : null}
              </>
            )}
          </div>
          {p.stock_quantity > 0 && p.stock_quantity <= 3 && (
            <p className="low-stock-note">بقي {formatCount(p.stock_quantity)} فقط</p>
          )}
          {needsVariant && (
            <div className="variant-picker">
              <span className="variant-picker-label">
                {selectedVariant ? `الخيار المختار: ${selectedVariant.label}` : 'اختاري الخيار'}
              </span>
              <div className="variant-options" role="group" aria-label="خيارات القطعة">
                {variants.map((variant) => (
                  <button
                    key={variant.id}
                    type="button"
                    className={`variant-option ${variantId === variant.id ? 'is-active' : ''}`}
                    aria-pressed={variantId === variant.id}
                    disabled={variant.stock_quantity < 1}
                    onClick={() => {
                      setVariantId(variant.id);
                      setQty(1);
                    }}
                  >
                    {variant.label}
                    {variant.stock_quantity < 1 ? ' — نفد' : ''}
                  </button>
                ))}
              </div>
              {outOfStockVariants.length > 0 && (
                <div className="variant-alerts">
                  {outOfStockVariants.map((variant) => (
                    <div className="variant-alert-row" key={variant.id}>
                      {variantAlertDone.includes(variant.label) ? (
                        <span className="stock-alert-done" role="status">
                          <CheckCircle2 size={15} /> سنعلمك عند توفر {variant.label}
                        </span>
                      ) : variantAlertFor === variant.id ? (
                        <form
                          className="variant-alert-form"
                          onSubmit={(e) => submitVariantAlert(e, variant)}
                        >
                          <label>
                            رقمك للإشعار عند توفر {variant.label}
                            <input
                              required
                              type="tel"
                              inputMode="tel"
                              autoComplete="tel"
                              value={variantAlertPhone}
                              onChange={(e) => {
                                setVariantAlertPhone(e.target.value);
                                if (variantAlertError) setVariantAlertError('');
                              }}
                              placeholder="07xxxxxxxxx"
                              dir="ltr"
                              aria-invalid={Boolean(variantAlertError)}
                            />
                          </label>
                          <button className="button outline" disabled={variantAlertLoading}>
                            {variantAlertLoading ? 'جارٍ التسجيل...' : 'أعلميني عند التوفر'}
                          </button>
                          {variantAlertError && (
                            <span className="field-error" role="alert">{variantAlertError}</span>
                          )}
                        </form>
                      ) : (
                        <button
                          type="button"
                          className="size-guide-link variant-alert-trigger"
                          onClick={() => {
                            setVariantAlertFor(variant.id);
                            setVariantAlertError('');
                          }}
                        >
                          <Bell size={14} aria-hidden="true" /> أعلميني عند توفر {variant.label}
                        </button>
                      )}
                    </div>
                  ))}
                </div>
              )}
            </div>
          )}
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
          <div className="modal-guide-links">
            <button type="button" className="size-guide-link" onClick={onSizeGuide}>
              <Ruler size={15} aria-hidden="true" /> دليل المقاسات
            </button>
            <button type="button" className="size-guide-link" onClick={onCare}>
              <ShieldCheck size={15} aria-hidden="true" /> العناية بالفضة
            </button>
          </div>
          <div className="modal-buy">
            <div className="qty-control qty-large">
              <button aria-label="تقليل الكمية" onClick={() => setQty(Math.max(1, qty - 1))}><Minus size={16} /></button>
              <span>{formatCount(qty)}</span>
              <button
                aria-label="زيادة الكمية"
                onClick={() => setQty(Math.min(Math.max(1, effectiveStock), qty + 1))}
                disabled={qty >= effectiveStock}
              >
                <Plus size={16} />
              </button>
            </div>
            <button
              className="button dark"
              disabled={effectiveStock < 1 || (needsVariant && !selectedVariant)}
              onClick={() => onAdd(p, qty, selectedVariant)}
            >
              {needsVariant && !selectedVariant
                ? 'اختاري الخيار أولاً'
                : 'أضيفي إلى الحقيبة'} <ShoppingBag size={17} />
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
          {p.stock_quantity === 0 && (
            <div className="stock-alert" id={`stock-alert-${p.id}`} tabIndex={-1}>
              <div className="stock-alert-head">
                <Bell size={17} aria-hidden="true" />
                <div>
                  <b>هذه القطعة نافدة حالياً</b>
                  <span>اتركي رقمك لنعلمك عند توفرها.</span>
                </div>
              </div>
              {alertDone ? (
                <p className="stock-alert-done" role="status">
                  <CheckCircle2 size={17} /> تم تسجيل رقمك، سنعلمك عند توفر القطعة.
                </p>
              ) : (
                <form className="stock-alert-form" onSubmit={submitStockAlert}>
                  <label>
                    رقم الهاتف
                    <input
                      required
                      type="tel"
                      inputMode="tel"
                      autoComplete="tel"
                      value={alertPhone}
                      onChange={(e) => {
                        setAlertPhone(e.target.value);
                        if (alertError) setAlertError('');
                      }}
                      placeholder="07xxxxxxxxx"
                      dir="ltr"
                      aria-invalid={Boolean(alertError)}
                      aria-describedby={alertError ? `stock-alert-error-${p.id}` : undefined}
                    />
                  </label>
                  <button className="button outline" disabled={alertLoading}>
                    {alertLoading ? 'جارٍ التسجيل...' : 'أعلميني عند التوفر'}
                  </button>
                  {alertError && (
                    <span className="field-error" id={`stock-alert-error-${p.id}`} role="alert">
                      {alertError}
                    </span>
                  )}
                </form>
              )}
            </div>
          )}
          {productReviews.length > 0 && (
            <div className="modal-reviews">
              <h3>آراء العميلات</h3>
              <div className="modal-review-list">
                {productReviews.map((review) => (
                  <article className="modal-review" key={review.id}>
                    <div className="modal-review-head">
                      <span
                        className="stars"
                        aria-label={`تقييم ${formatCount(Number(review.rating))} من 5`}
                      >
                        {formatStars(Number(review.rating))}
                      </span>
                      <small>{new Date(review.created_at).toLocaleDateString('ar-IQ')}</small>
                    </div>
                    {review.comment?.trim() ? (
                      <p className="modal-review-text">{review.comment.trim()}</p>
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
            </div>
          )}
          <div className="review-box">
            <h3>
              <Star size={15} aria-hidden="true" /> قيّمي هذه القطعة
            </h3>
            {reviewDone ? (
              <p className="review-done" role="status">
                <CheckCircle2 size={16} /> شكراً، تم حفظ تقييمك.
              </p>
            ) : (
              <form className="review-form" onSubmit={submitReview}>
                <div className="review-stars-input" role="radiogroup" aria-label="التقييم بالنجوم">
                  {[1, 2, 3, 4, 5].map((value) => (
                    <button
                      key={value}
                      type="button"
                      role="radio"
                      aria-checked={reviewStars === value}
                      aria-label={`${value} ${value === 1 ? 'نجمة' : 'نجوم'}`}
                      className={reviewStars >= value ? 'is-on' : ''}
                      onClick={() => setReviewStars(value)}
                    >
                      <Star size={22} fill={reviewStars >= value ? 'currentColor' : 'none'} />
                    </button>
                  ))}
                </div>
                <label>
                  تعليق (اختياري)
                  <textarea
                    rows={3}
                    maxLength={500}
                    value={reviewComment}
                    onChange={(e) => setReviewComment(e.target.value)}
                    placeholder="ما رأيك بالقطعة؟"
                  />
                </label>
                <label>
                  رقم الطلب
                  <input
                    required
                    value={reviewOrder}
                    onChange={(e) => setReviewOrder(e.target.value)}
                    placeholder="AT-20261221-000001"
                    dir="ltr"
                    autoComplete="off"
                  />
                </label>
                <label>
                  رقم الهاتف
                  <input
                    required
                    type="tel"
                    inputMode="tel"
                    autoComplete="tel"
                    value={reviewPhone}
                    onChange={(e) => {
                      setReviewPhone(e.target.value);
                      if (reviewError) setReviewError('');
                    }}
                    placeholder="07xxxxxxxxx"
                    dir="ltr"
                  />
                </label>
                <span className="review-hint">يُقبل التقييم بعد وصول الطلب إلى حالة التوصيل.</span>
                {reviewError && (
                  <span className="field-error" role="alert">{reviewError}</span>
                )}
                <button className="button outline" disabled={reviewLoading}>
                  {reviewLoading ? 'جارٍ الحفظ...' : 'حفظ التقييم'}
                </button>
              </form>
            )}
          </div>
          <div className="modal-links">
            <a
              href={waLink(
                pricesHiddenNow()
                  ? `مرحباً AT SILVER، أود الاستفسار عن سعر وتفاصيل ${p.name} (${p.sku}).`
                  : `مرحباً AT SILVER، أود الاستفسار عن ${p.name} (${p.sku}).`,
              )}
              target="_blank"
              rel="noreferrer"
            >
              <MessageCircle size={17} /> استفسار عبر واتساب
            </a>
            <button
              onClick={async () => {
                try {
                  if (navigator.share) {
                    await navigator.share({ title: p.name, text: p.description, url: shareUrl });
                  } else {
                    await navigator.clipboard.writeText(shareUrl);
                  }
                } catch {
                  /* closed share sheet */
                }
              }}
            >
              <Share2 size={16} /> مشاركة
            </button>
            <a href={waLink(shareWhatsAppText)} target="_blank" rel="noreferrer">
              <MessageCircle size={16} /> مشاركة عبر واتساب
            </a>
            <button
              type="button"
              className={`compare-link ${compared ? 'is-active' : ''}`}
              aria-pressed={compared}
              onClick={onCompare}
            >
              <Scale size={16} /> {compared ? 'في المقارنة' : 'أضيفي للمقارنة'}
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
                    <img
                      className={isStoryImage(imageUrl(r)) ? 'story-fit' : undefined}
                      src={imageUrl(r)}
                      alt=""
                      loading="lazy"
                      decoding="async"
                      width={900}
                      height={1200}
                    />
                    <span>{r.name}</span>
                    <b>{formatStorePrice(r.price_iqd)}</b>
                  </button>
                ))}
              </div>
            </div>
          )}
          {pairings.length > 0 && (
            <div className="related pairings">
              <h3>نسّقيها مع</h3>
              <div className="related-row">
                {pairings.map((r) => (
                  <button
                    key={r.id}
                    className="related-item"
                    onClick={() => onSelect(r)}
                    aria-label={`عرض ${r.name}`}
                  >
                    <img
                      className={isStoryImage(imageUrl(r)) ? 'story-fit' : undefined}
                      src={imageUrl(r)}
                      alt=""
                      loading="lazy"
                      decoding="async"
                      width={900}
                      height={1200}
                    />
                    <span>{r.name}</span>
                    <b>{formatStorePrice(r.price_iqd)}</b>
                  </button>
                ))}
              </div>
            </div>
          )}
        </div>
      </div>
      {fullscreen && (
        <div
          className="photo-full"
          ref={fullscreenRef}
          role="dialog"
          aria-modal="true"
          aria-label="صورة المنتج بملء الشاشة"
          onClick={() => setFullscreen(false)}
        >
          <img src={images[photo] || imageUrl(p)} alt={p.name} style={imgFocusStyle(p)} />
          <button
            type="button"
            className="photo-full-close"
            aria-label="إغلاق العارض"
            onClick={(e) => {
              e.stopPropagation();
              setFullscreen(false);
            }}
          >
            <X size={20} />
          </button>
          {images.length > 1 && (
            <>
              <button
                type="button"
                className="photo-full-nav"
                aria-label="الصورة السابقة"
                onClick={(e) => {
                  e.stopPropagation();
                  setPhoto((i) => (i - 1 + images.length) % images.length);
                }}
              >
                ‹
              </button>
              <button
                type="button"
                className="photo-full-nav"
                aria-label="الصورة التالية"
                onClick={(e) => {
                  e.stopPropagation();
                  setPhoto((i) => (i + 1) % images.length);
                }}
              >
                ›
              </button>
            </>
          )}
        </div>
      )}
    </div>
  );
}
