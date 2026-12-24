import { useEffect, useRef, useState, type FormEvent } from 'react';
import { X, ArrowLeft, ShieldCheck, MapPin } from 'lucide-react';
import { supabase } from '../lib/supabase';
import { governorates, formatCount, formatIQD, isStoryImage, pricesHiddenNow } from '../data';
import {
  calculateOrderTotal,
  deliveryFeeFor,
  enabledGovernorates,
  isIraqiPhone,
  normalizeIraqiPhone,
} from '../lib/commerce.js';
import type { CartLine, CustomerAddress } from '../types';
import { useFocusTrap } from '../hooks/useFocusTrap';

type CheckoutProps = {
  cart: CartLine[];
  subtotal: number;
  deliveryFees: Record<string, number | null>;
  freeShippingThreshold: number;
  deliveryNote?: string;
  onClose: () => void;
  onOrder: (data: {
    name: string;
    phone: string;
    gov: string;
    city: string;
    address: string;
    notes: string;
    coupon: string;
    giftWrap: boolean;
    giftMessage: string;
  }) => Promise<void>;
};

const imageUrl = (p: { images?: string[] }) => p.images?.[0] || '/products/necklace-22.jpg';

export default function Checkout({
  cart,
  subtotal,
  deliveryFees,
  freeShippingThreshold,
  deliveryNote = '',
  onClose,
  onOrder,
}: CheckoutProps) {
  const [loading, setLoading] = useState(false);
  const [form, setForm] = useState({ name: '', phone: '', gov: 'بغداد', city: '', address: '', notes: '' });
  const [giftWrap, setGiftWrap] = useState(false);
  const [giftMessage, setGiftMessage] = useState('');
  const [addresses, setAddresses] = useState<CustomerAddress[]>([]);
  const allowedGovernorates = enabledGovernorates(deliveryFees, governorates);
  const deliveryDisabled = allowedGovernorates.length === 0;
  const govOptions = deliveryDisabled ? governorates : allowedGovernorates;
  const baseDeliveryFee = Number(deliveryFees[form.gov] ?? deliveryFees.default) || 0;
  const deliveryFee = deliveryFeeFor(subtotal, freeShippingThreshold, baseDeliveryFee);
  const [phoneError, setPhoneError] = useState('');
  const [coupon, setCoupon] = useState('');
  const [couponCode, setCouponCode] = useState('');
  const [couponDiscount, setCouponDiscount] = useState<number | null>(null);
  const [couponError, setCouponError] = useState('');
  const [couponMessage, setCouponMessage] = useState('');
  const [checkingCoupon, setCheckingCoupon] = useState(false);
  const dialogRef = useRef<HTMLDivElement>(null);

  useFocusTrap(true, dialogRef, onClose, 'input:not([disabled])');

  useEffect(() => {
    const client = supabase;
    if (!client) return;
    let alive = true;
    const load = async () => {
      const { data: session } = await client.auth.getSession();
      if (!session.session?.user) return;
      const { data, error } = await client
        .from('customer_addresses')
        .select('*')
        .order('is_default', { ascending: false })
        .order('created_at', { ascending: false });
      if (!alive) return;
      if (!error && data) setAddresses(data as CustomerAddress[]);
    };
    void load();
    return () => {
      alive = false;
    };
  }, []);

  useEffect(() => {
    if (!allowedGovernorates.length) return;
    setForm((f) =>
      allowedGovernorates.includes(f.gov) ? f : { ...f, gov: allowedGovernorates[0] },
    );
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [deliveryFees]);

  const fillFromAddress = (a: CustomerAddress) => {
    setForm((f) => ({
      ...f,
      name: a.name,
      phone: a.phone,
      gov: govOptions.includes(a.governorate) ? a.governorate : (govOptions[0] || 'بغداد'),
      city: a.city,
      address: a.address,
    }));
    setPhoneError('');
  };

  const discount = couponDiscount ?? 0;
  const total = calculateOrderTotal(subtotal, discount, deliveryFee);

  const applyCoupon = async () => {
    if (checkingCoupon || loading) return;
    const code = coupon.trim();
    setCouponError('');
    setCouponMessage('');
    if (!code) {
      setCouponError('أدخلي كود الخصم.');
      return;
    }
    if (!supabase) {
      setCouponError('كود الخصم يحتاج إعداد Supabase.');
      return;
    }
    setCheckingCoupon(true);
    try {
      const { data, error } = await supabase.rpc('check_coupon', {
        p_code: code,
        p_subtotal: subtotal,
        p_phone: normalizeIraqiPhone(form.phone) || null,
      });
      if (error) {
        setCouponDiscount(null);
        setCouponCode('');
        setCouponError(error.message || 'تعذر التحقق من كود الخصم. حاولي مرة أخرى.');
        return;
      }
      if (!data || !data.valid) {
        setCouponDiscount(null);
        setCouponCode('');
        setCouponError((data && data.message) || 'كود الخصم غير صالح أو منتهي أو تجاوز حد الاستخدام.');
        return;
      }
      setCouponDiscount(Math.max(0, Number(data.discount_iqd) || 0));
      setCouponCode(String(data.coupon_code || code).toUpperCase());
      setCouponMessage('تم تطبيق كود الخصم.');
    } catch (err) {
      setCouponDiscount(null);
      setCouponCode('');
      setCouponError(err instanceof Error ? err.message : 'تعذر التحقق من كود الخصم. حاولي مرة أخرى.');
    } finally {
      setCheckingCoupon(false);
    }
  };

  const submit = async (e: FormEvent) => {
    e.preventDefault();
    const phone = normalizeIraqiPhone(form.phone);
    if (!isIraqiPhone(phone)) {
      setPhoneError('أدخلي رقم هاتف عراقي صحيح يبدأ بـ 07.');
      return;
    }
    setPhoneError('');
    setLoading(true);
    try {
      await onOrder({
        ...form,
        phone,
        coupon: couponCode || coupon.trim(),
        giftWrap,
        giftMessage: giftWrap ? giftMessage.trim() : '',
      });
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="modal-scrim" onMouseDown={onClose} role="presentation">
      <div
        className="checkout-modal"
        ref={dialogRef}
        role="dialog"
        aria-modal="true"
        aria-labelledby="checkout-title"
        onMouseDown={(e) => e.stopPropagation()}
      >
        <button className="modal-close icon-btn" aria-label="إغلاق" onClick={onClose}><X size={20} /></button>
        <div className="checkout-form" data-lenis-prevent>
          <h2 id="checkout-title">تفاصيل التوصيل</h2>
          <p className="checkout-intro">املئي البيانات وسنتصل بك لتأكيد الطلب. الدفع نقداً عند الاستلام.</p>
          {addresses.length > 0 && (
            <div className="checkout-addresses">
              <span className="checkout-addresses-label">
                <MapPin size={15} aria-hidden="true" /> عناوينك المحفوظة
              </span>
              <div className="checkout-addresses-list">
                {addresses.map((a) => (
                  <button
                    type="button"
                    key={a.id}
                    className="checkout-address-chip"
                    onClick={() => fillFromAddress(a)}
                  >
                    <b>
                      {a.name}
                      {a.is_default ? ' · الافتراضي' : ''}
                    </b>
                    <small>
                      {a.governorate}، {a.city} — {a.address}
                    </small>
                  </button>
                ))}
              </div>
            </div>
          )}
          <form onSubmit={submit}>
            <label>
              الاسم الكامل
              <input
                required
                minLength={3}
                autoComplete="name"
                value={form.name}
                onChange={(e) => setForm({ ...form, name: e.target.value })}
                placeholder="الاسم كما تحبين أن نناديك"
              />
            </label>
            <label>
              رقم الهاتف
              <input
                required
                inputMode="tel"
                autoComplete="tel"
                value={form.phone}
                onChange={(e) => {
                  setForm({ ...form, phone: e.target.value });
                  if (phoneError) setPhoneError('');
                }}
                placeholder="07xxxxxxxxx"
                dir="ltr"
                aria-invalid={Boolean(phoneError)}
                aria-describedby={phoneError ? 'phone-error' : undefined}
              />
              {phoneError && <span className="field-error" id="phone-error" role="alert">{phoneError}</span>}
            </label>
            <div className="form-row">
              <label>
                المحافظة
                <select value={form.gov} onChange={(e) => setForm({ ...form, gov: e.target.value })}>
                  {govOptions.map((g) => <option key={g}>{g}</option>)}
                </select>
                {deliveryDisabled && (
                  <span className="field-error" role="alert">التوصيل غير متاح حالياً لجميع المحافظات.</span>
                )}
              </label>
              <label>
                المدينة أو القضاء
                <input
                  required
                  value={form.city}
                  onChange={(e) => setForm({ ...form, city: e.target.value })}
                  placeholder="المدينة"
                />
              </label>
            </div>
            <label>
              عنوان التوصيل الكامل
              <textarea
                required
                minLength={8}
                rows={3}
                value={form.address}
                onChange={(e) => setForm({ ...form, address: e.target.value })}
                placeholder="الحي، الشارع، أقرب نقطة معروفة"
              />
            </label>
            <label>
              ملاحظات <span className="optional">اختياري</span>
              <textarea
                rows={2}
                value={form.notes}
                onChange={(e) => setForm({ ...form, notes: e.target.value })}
              />
            </label>
            <label className="gift-option">
              <input
                type="checkbox"
                checked={giftWrap}
                onChange={(e) => {
                  setGiftWrap(e.target.checked);
                  if (!e.target.checked) setGiftMessage('');
                }}
              />
              <span>تغليف الهدية <span className="optional">اختياري</span></span>
            </label>
            {giftWrap && (
              <label>
                رسالة البطاقة <span className="optional">اختياري</span>
                <textarea
                  rows={2}
                  value={giftMessage}
                  onChange={(e) => setGiftMessage(e.target.value)}
                  placeholder="اكتبي رسالة قصيرة ترفق مع الهدية"
                />
              </label>
            )}
            <div className="coupon-field">
              <label htmlFor="coupon-code">كود الخصم <span className="optional">اختياري</span></label>
              <div className="coupon-control">
                <input
                  id="coupon-code"
                  value={coupon}
                  disabled={checkingCoupon || loading}
                  onChange={(e) => {
                    setCoupon(e.target.value);
                    setCouponError('');
                    setCouponMessage('');
                    setCouponDiscount(null);
                    setCouponCode('');
                  }}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter') {
                      e.preventDefault();
                      applyCoupon();
                    }
                  }}
                  placeholder="أدخلي الكود"
                  dir="ltr"
                  autoComplete="off"
                  aria-invalid={Boolean(couponError)}
                  aria-describedby={couponError ? 'coupon-error' : undefined}
                />
                <button
                  type="button"
                  className="button outline"
                  disabled={checkingCoupon || loading}
                  onClick={applyCoupon}
                >
                  {checkingCoupon ? 'جارٍ التحقق...' : 'تطبيق'}
                </button>
              </div>
              {couponError && <span className="field-error" id="coupon-error" role="alert">{couponError}</span>}
              {couponMessage && <span className="coupon-ok" role="status">{couponMessage}</span>}
            </div>
            <button className="button dark full" disabled={loading || deliveryDisabled}>
              {loading ? (
                'جارٍ تسجيل الطلب...'
              ) : (
                <>
                  {pricesHiddenNow() ? 'تأكيد الطلب' : `تأكيد الطلب، ${formatIQD(total)}`} <ArrowLeft size={17} />
                </>
              )}
            </button>
            <p className="cod-note">
              <ShieldCheck size={15} /> الدفع نقداً عند الاستلام. تُحسب رسوم التوصيل حسب المحافظة.
            </p>
            {deliveryNote && <p className="cod-note">{deliveryNote}</p>}
          </form>
        </div>
        <aside className="checkout-summary" aria-label="ملخص الطلب" data-lenis-prevent>
          <h3>ملخص الطلب</h3>
          {cart.map((l) => (
            <div className="summary-item" key={l.product.id}>
              <img
                className={isStoryImage(imageUrl(l.product)) ? 'story-fit' : undefined}
                src={imageUrl(l.product)}
                alt=""
                width={900}
                height={1200}
              />
              <span>{l.product.name} <small>× {formatCount(l.qty)}</small></span>
              {!pricesHiddenNow() && <b>{formatIQD(l.product.price_iqd * l.qty)}</b>}
            </div>
          ))}
          {pricesHiddenNow() ? (
            <div className="summary-totals">
              <p className="summary-price-note">سيتم تأكيد السعر النهائي ورسوم التوصيل معك عبر واتساب.</p>
            </div>
          ) : (
            <div className="summary-totals">
              <div className="subtotal"><span>المجموع الفرعي</span><b>{formatIQD(subtotal)}</b></div>
              {discount > 0 && (
                <div className="subtotal discount-line">
                  <span>الخصم</span>
                  <b>-{formatIQD(discount)}</b>
                </div>
              )}
              <div className="subtotal">
                <span>رسوم التوصيل</span>
                <b>{formatIQD(deliveryFee)}</b>
              </div>
              <div className="subtotal total"><span>الإجمالي</span><b>{formatIQD(total)}</b></div>
            </div>
          )}
          <div className="payment-label">
            <span>طريقة الدفع</span>
            <b>نقداً عند الاستلام</b>
          </div>
        </aside>
      </div>
    </div>
  );
}
