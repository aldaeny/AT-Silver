import { useEffect, useRef, useState, type FormEvent } from 'react';
import { X, ArrowLeft, ShieldCheck, MapPin } from 'lucide-react';
import { supabase } from '../lib/supabase';
import { lineKeyFor, lineUnitPrice } from '../lib/variants';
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
  const [form, setForm] = useState({ name: '', phone: '', gov: 'بغداد', city: '', address: '' });
  const [giftWrap, setGiftWrap] = useState(false);
  const [giftMessage, setGiftMessage] = useState('');
  const [addresses, setAddresses] = useState<CustomerAddress[]>([]);
  const allowedGovernorates = enabledGovernorates(deliveryFees, governorates);
  const deliveryDisabled = allowedGovernorates.length === 0;
  const govOptions = deliveryDisabled ? governorates : allowedGovernorates;
  const baseDeliveryFee = Number(deliveryFees[form.gov] ?? deliveryFees.default) || 0;
  const deliveryFee = deliveryFeeFor(subtotal, freeShippingThreshold, baseDeliveryFee);
  const [phoneError, setPhoneError] = useState('');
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

  const total = calculateOrderTotal(subtotal, 0, deliveryFee);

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
          <p className="checkout-intro">املئي الاسم والهاتف والعنوان وسنتصل بك لتأكيد الطلب. الدفع نقداً عند الاستلام.</p>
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
            <div className="summary-item" key={lineKeyFor(l.product.id, l.variant?.id)}>
              <img
                className={isStoryImage(imageUrl(l.product)) ? 'story-fit' : undefined}
                src={imageUrl(l.product)}
                alt=""
                width={900}
                height={1200}
                loading="lazy"
                decoding="async"
              />
              <span>
                {l.product.name}
                {l.variant ? <small className="summary-variant"> — {l.variant.label}</small> : null}{' '}
                <small>× {formatCount(l.qty)}</small>
              </span>
              {!pricesHiddenNow() && <b>{formatIQD(lineUnitPrice(l) * l.qty)}</b>}
            </div>
          ))}
          {pricesHiddenNow() ? (
            <div className="summary-totals">
              <p className="summary-price-note">سيتم تأكيد السعر النهائي ورسوم التوصيل معك عبر واتساب.</p>
            </div>
          ) : (
            <div className="summary-totals">
              <div className="subtotal"><span>المجموع الفرعي</span><b>{formatIQD(subtotal)}</b></div>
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
