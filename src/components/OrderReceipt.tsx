import { useEffect } from 'react';
import { createPortal } from 'react-dom';
import { Printer } from 'lucide-react';
import { formatCount, formatIQD } from '../data';
import { ORDER_STATUS, type TrackResult } from '../types';

interface OrderReceiptProps {
  data: TrackResult;
  storeName: string;
  storePhone: string;
  buttonClassName?: string;
}

export default function OrderReceipt({
  data,
  storeName,
  storePhone,
  buttonClassName,
}: OrderReceiptProps) {
  useEffect(() => {
    const clear = () => {
      if (document.body.dataset.printMode === 'receipt') delete document.body.dataset.printMode;
    };
    window.addEventListener('afterprint', clear);
    return () => {
      window.removeEventListener('afterprint', clear);
      clear();
    };
  }, []);

  const printReceipt = () => {
    document.body.dataset.printMode = 'receipt';
    window.print();
  };

  const items = Array.isArray(data.items) ? data.items : [];
  const subtotal =
    data.subtotal_iqd !== null && data.subtotal_iqd !== undefined
      ? Number(data.subtotal_iqd)
      : items.reduce((sum, item) => sum + (Number(item.line_total_iqd) || 0), 0);
  const discount = Number(data.discount_iqd) || 0;
  const deliveryFee = Number(data.delivery_fee_iqd) || 0;
  const total =
    data.total_iqd !== null && data.total_iqd !== undefined
      ? Number(data.total_iqd)
      : Math.max(0, subtotal - discount + deliveryFee);
  const paymentMethodLabel = data.payment_method === 'transfer' ? 'تحويل مسبق' : 'الدفع عند الاستلام';
  const paymentStatusLabel =
    data.payment_status === 'paid'
      ? 'مدفوع'
      : data.payment_status === 'pending_transfer' || data.payment_method === 'transfer'
        ? 'بانتظار تأكيد التحويل'
        : 'الدفع عند الاستلام';
  const address = [data.governorate, data.city, data.address]
    .map((part) => (part || '').trim())
    .filter(Boolean)
    .join('، ');

  return (
    <>
      <button
        type="button"
        className={buttonClassName || 'button outline full receipt-print-trigger'}
        onClick={printReceipt}
      >
        <Printer size={16} aria-hidden="true" /> طباعة الإيصال
      </button>
      {createPortal(
        <div className="receipt-print" dir="rtl">
          <div className="receipt-sheet">
            <div className="receipt-head">
              <div>
                <h1>{storeName}</h1>
                <p>إيصال طلب</p>
                {storePhone ? (
                  <p>
                    للتواصل: <span dir="ltr">{storePhone}</span>
                  </p>
                ) : null}
              </div>
              <div className="receipt-meta">
                <span>رقم الطلب</span>
                <b dir="ltr">{data.order_number}</b>
                {data.created_at ? (
                  <p>{new Date(data.created_at).toLocaleString('ar-IQ')}</p>
                ) : null}
              </div>
            </div>
            <div className="receipt-rows">
              {data.customer_name ? (
                <div>
                  <span>العميلة</span>
                  <b>{data.customer_name}</b>
                </div>
              ) : null}
              {data.phone ? (
                <div>
                  <span>الهاتف</span>
                  <b dir="ltr">{data.phone}</b>
                </div>
              ) : null}
              {address ? (
                <div className="wide">
                  <span>عنوان التوصيل</span>
                  <b>{address}</b>
                </div>
              ) : null}
              <div>
                <span>طريقة الدفع</span>
                <b>{paymentMethodLabel}</b>
              </div>
              <div>
                <span>حالة الدفع</span>
                <b>{paymentStatusLabel}</b>
              </div>
              {data.status ? (
                <div>
                  <span>حالة الطلب</span>
                  <b>{ORDER_STATUS[data.status]?.label || data.status}</b>
                </div>
              ) : null}
            </div>
            <table className="receipt-table">
              <thead>
                <tr>
                  <th>القطعة</th>
                  <th>الكمية</th>
                  <th>السعر</th>
                  <th>المجموع</th>
                </tr>
              </thead>
              <tbody>
                {items.map((item, index) => (
                  <tr key={`${item.product_name}-${index}`}>
                    <td>
                      {item.product_name}
                      {item.variant_label ? ` (${item.variant_label})` : ''}
                    </td>
                    <td>{formatCount(Number(item.quantity) || 0)}</td>
                    <td>
                      {item.unit_price_iqd !== null && item.unit_price_iqd !== undefined
                        ? formatIQD(Number(item.unit_price_iqd))
                        : '—'}
                    </td>
                    <td>
                      {item.line_total_iqd !== null && item.line_total_iqd !== undefined
                        ? formatIQD(Number(item.line_total_iqd))
                        : '—'}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
            <div className="receipt-totals">
              <div>
                <span>المجموع الفرعي</span>
                <b>{formatIQD(subtotal)}</b>
              </div>
              {discount > 0 && (
                <div>
                  <span>الخصم</span>
                  <b>- {formatIQD(discount)}</b>
                </div>
              )}
              <div>
                <span>رسوم التوصيل</span>
                <b>{formatIQD(deliveryFee)}</b>
              </div>
              <div className="receipt-total-row">
                <span>الإجمالي</span>
                <b>{formatIQD(total)}</b>
              </div>
            </div>
            <p className="receipt-foot">
              شكراً لتسوقك من {storeName}. يُرجى الاحتفاظ بهذا الإيصال لمراجعة الطلب.
            </p>
          </div>
        </div>,
        document.body,
      )}
    </>
  );
}
