import { useState, type FormEvent } from 'react';
import { RotateCcw } from 'lucide-react';
import { ORDER_STATUS, type OrderItemRef, type TrackResult } from '../types';
import { supabase } from '../lib/supabase';
import { isIraqiPhone, normalizeIraqiPhone } from '../lib/commerce.js';
import OrderReceipt from './OrderReceipt';

export default function TrackView({
  onReorder,
  storeName,
  storePhone,
}: {
  onReorder: (items: OrderItemRef[]) => void;
  storeName: string;
  storePhone: string;
}) {
  const params = new URLSearchParams(window.location.search);
  const [orderNumber, setOrderNumber] = useState(() => params.get('order') || '');
  const [phone, setPhone] = useState(() => params.get('phone') || '');
  const [phoneError, setPhoneError] = useState('');
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);
  const [result, setResult] = useState<TrackResult | null>(null);

  const submit = async (e: FormEvent) => {
    e.preventDefault();
    if (loading) return;
    const cleanNumber = orderNumber.trim();
    const cleanPhone = normalizeIraqiPhone(phone);
    setPhoneError('');
    setError('');
    setResult(null);
    if (!cleanNumber) {
      setError('أدخلي رقم الطلب.');
      return;
    }
    if (!isIraqiPhone(cleanPhone)) {
      setPhoneError('أدخلي رقم هاتف عراقي صحيح يبدأ بـ 07.');
      return;
    }
    if (!supabase) {
      setError('تتبّع الطلب يحتاج إعداد Supabase.');
      return;
    }
    setLoading(true);
    try {
      const { data, error: rpcError } = await supabase.rpc('track_order', {
        p_order_number: cleanNumber,
        p_phone: cleanPhone,
      });
      if (rpcError) {
        setError(rpcError.message || 'تعذر تتبع الطلب. حاولي مرة أخرى.');
        return;
      }
      if (!data) {
        setError('لم نعثر على طلب بهذه البيانات.');
        return;
      }
      const tracked = data as TrackResult;
      setResult({
        ...tracked,
        history: Array.isArray(tracked.history) ? tracked.history : [],
        items: Array.isArray(tracked.items) ? tracked.items : [],
      });
    } catch (err) {
      setError(err instanceof Error ? err.message : 'تعذر تتبع الطلب. حاولي مرة أخرى.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <section className="favorites-page track-page" aria-labelledby="track-page-title">
      <div className="favorites-head">
        <div>
          <h1 id="track-page-title">تتبع الطلب</h1>
          <p className="favorites-count">أدخلي رقم الطلب ورقم الهاتف المسجّل لعرض حالته.</p>
        </div>
      </div>

      <div className="track-card">
        <form onSubmit={submit}>
          <label>
            رقم الطلب
            <input
              required
              value={orderNumber}
              onChange={(e) => setOrderNumber(e.target.value)}
              placeholder="AT-20261221-000001"
              dir="ltr"
              autoComplete="off"
            />
          </label>
          <label>
            رقم الهاتف
            <input
              required
              inputMode="tel"
              autoComplete="tel"
              value={phone}
              onChange={(e) => {
                setPhone(e.target.value);
                if (phoneError) setPhoneError('');
              }}
              placeholder="07xxxxxxxxx"
              dir="ltr"
              aria-invalid={Boolean(phoneError)}
              aria-describedby={phoneError ? 'track-page-phone-error' : undefined}
            />
            {phoneError && (
              <span className="field-error" id="track-page-phone-error" role="alert">{phoneError}</span>
            )}
          </label>
          {error && <div className="form-error" role="alert">{error}</div>}
          <button className="button dark full" disabled={loading}>
            {loading ? 'جارٍ البحث...' : 'تتبّع الطلب'}
          </button>
        </form>

        {result && (
          <div className="track-result" aria-live="polite">
            <div className="track-order">
              <span>رقم الطلب</span>
              <b dir="ltr">{result.order_number}</b>
            </div>
            <div className="track-current">
              <span>الحالة الحالية</span>
              <b className={`track-status is-${result.status}`}>
                {ORDER_STATUS[result.status]?.label || result.status}
              </b>
            </div>
            {result.payment_status && (
              <div className="track-current">
                <span>حالة الدفع</span>
                <b
                  className={`track-status ${
                    result.payment_status === 'paid'
                      ? 'is-delivered'
                      : result.payment_status === 'pending_transfer'
                        ? 'is-new'
                        : ''
                  }`}
                >
                  {result.payment_status === 'paid'
                    ? 'مدفوع'
                    : result.payment_status === 'pending_transfer'
                      ? 'بانتظار تأكيد التحويل'
                      : 'الدفع عند الاستلام'}
                </b>
              </div>
            )}
            {result.items && result.items.length > 0 && (
              <button
                type="button"
                className="button outline full track-reorder"
                onClick={() => onReorder(result.items || [])}
              >
                <RotateCcw size={16} aria-hidden="true" /> إعادة الطلب
              </button>
            )}
            <OrderReceipt data={result} storeName={storeName} storePhone={storePhone} />
            <h3>سجل الحالات</h3>
            {result.history.length ? (
              <div className="history-list">
                {result.history.map((entry, index) => (
                  <div key={`${entry.status}-${entry.changed_at}-${index}`}>
                    <span>{ORDER_STATUS[entry.status]?.label || entry.status}</span>
                    <small>{new Date(entry.changed_at).toLocaleString('ar-IQ')}</small>
                  </div>
                ))}
              </div>
            ) : (
              <p className="track-empty">لا يوجد سجل حالات لهذا الطلب بعد.</p>
            )}
          </div>
        )}
      </div>
    </section>
  );
}
