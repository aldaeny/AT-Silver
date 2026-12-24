import { useEffect, useState, type FormEvent } from 'react';
import { LogOut, Package, Pencil, CheckCircle2, MessageCircle, Heart, MapPin, RotateCcw } from 'lucide-react';
import { formatIQD, pieceCount, pricesHiddenNow, type Product } from '../data';
import { ORDER_STATUS, type OrderItemRef } from '../types';
import { supabase } from '../lib/supabase';
import { isIraqiPhone, normalizeIraqiPhone } from '../lib/commerce.js';
import ProductCard, { formatStars, type RatingStat } from './ProductCard';
import AddressesView from './AddressesView';

const AUTH_DOMAIN = '@customers.atsilver';

type CustomerOrder = {
  id: string;
  order_number: string;
  status: string;
  total_iqd: number | string;
  created_at: string;
  governorate?: string | null;
  customer_name?: string | null;
  items?: {
    product_id?: string | null;
    product_name: string;
    quantity: number | string;
    line_total_iqd: number | string;
  }[];
};

interface AccountViewProps {
  products: Product[];
  favorites: string[];
  compareIds: string[];
  ratings: Map<string, RatingStat>;
  onFavoritesReplace: (ids: string[]) => void;
  onOpen: (product: Product) => void;
  onAdd: (product: Product, qty?: number) => void;
  onCompare: (id: string) => void;
  onReorder: (items: OrderItemRef[]) => void;
}

export default function AccountView({
  products,
  favorites,
  compareIds,
  ratings,
  onFavoritesReplace,
  onOpen,
  onAdd,
  onCompare,
  onReorder,
}: AccountViewProps) {
  const [phone, setPhone] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const [sessionEmail, setSessionEmail] = useState<string | null>(null);
  const [sessionUserId, setSessionUserId] = useState<string | null>(null);
  const [orders, setOrders] = useState<CustomerOrder[]>([]);
  const [loadingOrders, setLoadingOrders] = useState(false);
  const [ordersError, setOrdersError] = useState('');
  const [expanded, setExpanded] = useState<string | null>(null);
  const [profileName, setProfileName] = useState('');
  const [profilePhone, setProfilePhone] = useState('');
  const [nameDraft, setNameDraft] = useState('');
  const [nameEditing, setNameEditing] = useState(false);
  const [nameSaving, setNameSaving] = useState(false);
  const [nameSaved, setNameSaved] = useState(false);
  const [nameError, setNameError] = useState('');
  const [phoneEditing, setPhoneEditing] = useState(false);
  const [newPhone, setNewPhone] = useState('');
  const [phoneCode, setPhoneCode] = useState('');
  const [phoneSent, setPhoneSent] = useState<{ phone: string; code: string } | null>(null);
  const [phoneSending, setPhoneSending] = useState(false);
  const [phoneVerifying, setPhoneVerifying] = useState(false);
  const [phoneError, setPhoneError] = useState('');
  const [phoneNote, setPhoneNote] = useState('');
  const [accountFavs, setAccountFavs] = useState<string[]>([]);
  const [favsLoading, setFavsLoading] = useState(false);
  const [favsError, setFavsError] = useState('');
  const [whatsappUpdates, setWhatsappUpdates] = useState(true);
  const [notifySaving, setNotifySaving] = useState(false);
  const [notifyError, setNotifyError] = useState('');
  const [addressesOpen, setAddressesOpen] = useState(false);
  const [cancellingId, setCancellingId] = useState<string | null>(null);
  const [cancelFeedback, setCancelFeedback] = useState<{
    orderNumber: string;
    kind: 'ok' | 'error';
    text: string;
  } | null>(null);

  const isCustomer = Boolean(sessionEmail?.endsWith(AUTH_DOMAIN));

  // دمج المفضلة المحلية مع مفضلة الحساب، فتنتقل بين الأجهزة.
  const mergeFavorites = async (userId: string) => {
    if (!supabase) return;
    setFavsLoading(true);
    setFavsError('');
    try {
      let local: string[] = [];
      try {
        const parsed = JSON.parse(localStorage.getItem('ats-favs') || '[]') as unknown;
        if (Array.isArray(parsed)) local = parsed.filter((v): v is string => typeof v === 'string');
      } catch {
        local = [];
      }
      if (local.length) {
        await supabase
          .from('favorites')
          .upsert(
            local.map((pid) => ({ user_id: userId, product_id: pid })),
            { onConflict: 'user_id,product_id', ignoreDuplicates: true },
          );
      }
      const { data, error } = await supabase
        .from('favorites')
        .select('product_id')
        .eq('user_id', userId)
        .order('created_at', { ascending: false });
      if (error) {
        setFavsError('تعذر تحميل مفضلتك. حاولي مرة أخرى.');
        setFavsLoading(false);
        return;
      }
      const dbIds = (data || [])
        .map((row) => (row as { product_id: string }).product_id)
        .filter(Boolean);
      const merged = Array.from(new Set([...local, ...dbIds]));
      onFavoritesReplace(merged);
      setAccountFavs(dbIds);
    } catch {
      setFavsError('تعذر تحميل مفضلتك. حاولي مرة أخرى.');
    }
    setFavsLoading(false);
  };

  const removeAccountFav = async (id: string) => {
    if (!supabase || !sessionUserId) return;
    const { error } = await supabase
      .from('favorites')
      .delete()
      .eq('user_id', sessionUserId)
      .eq('product_id', id);
    if (error) return;
    setAccountFavs((list) => list.filter((x) => x !== id));
    onFavoritesReplace(favorites.filter((x) => x !== id));
  };

  const toggleWhatsappUpdates = async () => {
    if (!supabase || !sessionUserId || notifySaving) return;
    const next = !whatsappUpdates;
    setWhatsappUpdates(next);
    setNotifySaving(true);
    setNotifyError('');
    const { error } = await supabase
      .from('profiles')
      .update({ whatsapp_updates: next })
      .eq('id', sessionUserId);
    setNotifySaving(false);
    if (error) {
      setWhatsappUpdates(!next);
      setNotifyError('تعذر حفظ التفضيل. حاولي مرة أخرى.');
    }
  };

  const loadOrders = async () => {
    if (!supabase) return;
    setLoadingOrders(true);
    setOrdersError('');
    const { data, error } = await supabase.rpc('customer_orders');
    if (error) setOrdersError('تعذر تحميل طلباتك. حاولي مرة أخرى.');
    else setOrders((data || []) as CustomerOrder[]);
    setLoadingOrders(false);
  };

  const cancelOrder = async (order: CustomerOrder) => {
    if (!supabase || !order.id || cancellingId) return;
    if (!window.confirm(`هل تريدين إلغاء الطلب ${order.order_number}؟`)) return;
    setCancellingId(order.id);
    setCancelFeedback(null);
    try {
      const { error } = await supabase.rpc('cancel_customer_order', { p_order_id: order.id });
      if (error) {
        setCancelFeedback({
          orderNumber: order.order_number,
          kind: 'error',
          text: error.message || 'تعذر إلغاء الطلب. حاولي مرة أخرى.',
        });
        return;
      }
      setOrders((list) =>
        list.map((o) => (o.id === order.id ? { ...o, status: 'cancelled' } : o)),
      );
      setCancelFeedback({
        orderNumber: order.order_number,
        kind: 'ok',
        text: 'تم إلغاء الطلب وإرجاع الكميات إلى المخزون.',
      });
    } catch (err) {
      setCancelFeedback({
        orderNumber: order.order_number,
        kind: 'error',
        text: err instanceof Error ? err.message : 'تعذر إلغاء الطلب. حاولي مرة أخرى.',
      });
    } finally {
      setCancellingId(null);
    }
  };

  const loadProfile = async (userId: string) => {
    if (!supabase) return;
    const { data } = await supabase
      .from('profiles')
      .select('name, phone, whatsapp_updates')
      .eq('id', userId)
      .maybeSingle();
    const row = data as {
      name?: string | null;
      phone?: string | null;
      whatsapp_updates?: boolean | null;
    } | null;
    setProfileName(row?.name || '');
    setNameDraft(row?.name || '');
    setProfilePhone(row?.phone || '');
    setWhatsappUpdates(row?.whatsapp_updates !== false);
  };

  useEffect(() => {
    if (!supabase) return;
    supabase.auth.getSession().then(({ data }) => {
      const email = data.session?.user?.email || null;
      const userId = data.session?.user?.id || null;
      setSessionEmail(email);
      setSessionUserId(userId);
      if (email?.endsWith(AUTH_DOMAIN) && userId) {
        loadOrders();
        loadProfile(userId);
        void mergeFavorites(userId);
      }
    });
  }, []);

  const submit = async (e: FormEvent) => {
    e.preventDefault();
    if (!supabase) return;
    setBusy(true);
    setError('');
    const digits = phone.replace(/\D/g, '');
    const { data, error: signInError } = await supabase.auth.signInWithPassword({
      email: `${digits}${AUTH_DOMAIN}`,
      password,
    });
    setBusy(false);
    if (signInError) {
      setError('تعذر تسجيل الدخول. تحققي من رقم الهاتف وكلمة المرور.');
      return;
    }
    setPassword('');
    setSessionEmail(`${digits}${AUTH_DOMAIN}`);
    const userId = data.user?.id || null;
    setSessionUserId(userId);
    if (userId) {
      loadProfile(userId);
      void mergeFavorites(userId);
    }
    loadOrders();
  };

  const signOut = async () => {
    if (!supabase) return;
    await supabase.auth.signOut();
    setSessionEmail(null);
    setSessionUserId(null);
    setOrders([]);
    setOrdersError('');
    setExpanded(null);
    setPhone('');
    setPassword('');
    setError('');
    setProfileName('');
    setProfilePhone('');
    setNameDraft('');
    setNameEditing(false);
    setNameSaved(false);
    setNameError('');
    setAccountFavs([]);
    setFavsError('');
    setWhatsappUpdates(true);
    setNotifyError('');
    setAddressesOpen(false);
    setCancellingId(null);
    setCancelFeedback(null);
    resetPhoneChange();
  };

  const resetPhoneChange = () => {
    setPhoneEditing(false);
    setNewPhone('');
    setPhoneCode('');
    setPhoneSent(null);
    setPhoneError('');
    setPhoneNote('');
  };

  const saveName = async (e: FormEvent) => {
    e.preventDefault();
    if (!supabase || !sessionUserId) return;
    const clean = nameDraft.trim();
    if (clean.length < 3) {
      setNameError('أدخلي اسماً من ثلاثة أحرف على الأقل.');
      return;
    }
    setNameSaving(true);
    setNameError('');
    const { error } = await supabase
      .from('profiles')
      .update({ name: clean })
      .eq('id', sessionUserId);
    setNameSaving(false);
    if (error) {
      setNameError('تعذر حفظ الاسم. حاولي مرة أخرى.');
      return;
    }
    setProfileName(clean);
    setNameSaved(true);
    setNameEditing(false);
  };

  // الاسم المحفوظ في الملف يظهر في بطاقة البيانات، وإلا اسم آخر طلب.
  const name = profileName.trim() || orders.find((o) => o.customer_name)?.customer_name || '';
  // الرقم المعروض: رقم الملف المتحقق منه، وإلا الرقم المُدخل عند الدخول.
  const displayPhone = profilePhone.trim() || phone;
  // القطع المحفوظة في مفضلة الحساب والمتوفرة في الكتالوج.
  const saved = products.filter((p) => accountFavs.includes(p.id));

  if (addressesOpen) {
    return (
      <AddressesView
        defaultName={name}
        defaultPhone={displayPhone}
        onBack={() => setAddressesOpen(false)}
      />
    );
  }

  const requestPhoneChange = async (e: FormEvent) => {
    e.preventDefault();
    if (!supabase) return;
    const clean = normalizeIraqiPhone(newPhone);
    if (!isIraqiPhone(clean)) {
      setPhoneError('أدخلي رقم هاتف عراقي صحيح يبدأ بـ 07.');
      return;
    }
    setPhoneSending(true);
    setPhoneError('');
    try {
      const { data, error } = await supabase.rpc('request_phone_change', { p_new_phone: clean });
      if (error) {
        setPhoneError(error.message || 'تعذر إرسال الرمز. حاولي مرة أخرى.');
        return;
      }
      const payload = data as { code?: string } | null;
      if (!payload?.code) {
        setPhoneError('تعذر إرسال الرمز. حاولي مرة أخرى.');
        return;
      }
      setPhoneSent({ phone: clean, code: payload.code });
      setPhoneNote('');
    } catch (err) {
      setPhoneError(err instanceof Error ? err.message : 'تعذر إرسال الرمز. حاولي مرة أخرى.');
    } finally {
      setPhoneSending(false);
    }
  };

  const verifyPhoneChange = async (e: FormEvent) => {
    e.preventDefault();
    if (!supabase || !phoneSent) return;
    if (!/^[0-9]{6}$/.test(phoneCode.trim())) {
      setPhoneError('أدخلي رمز التحقق المكوّن من ستة أرقام.');
      return;
    }
    setPhoneVerifying(true);
    setPhoneError('');
    try {
      const { error } = await supabase.rpc('verify_phone_change', {
        p_new_phone: phoneSent.phone,
        p_code: phoneCode.trim(),
      });
      if (error) {
        setPhoneError(error.message || 'تعذر التحقق. حاولي مرة أخرى.');
        return;
      }
      setProfilePhone(phoneSent.phone);
      // تحديث بريد حساب Supabase ليطابق الرقم الجديد حتى يبقى الدخول والطلبات مرتبطين به.
      let emailPending = false;
      try {
        const { data: updated, error: emailError } = await supabase.auth.updateUser({
          email: `${phoneSent.phone}${AUTH_DOMAIN}`,
        });
        if (emailError || (updated?.user && updated.user.email !== `${phoneSent.phone}${AUTH_DOMAIN}`)) {
          emailPending = true;
        }
      } catch {
        emailPending = true;
      }
      const { data: session } = await supabase.auth.getSession();
      setSessionEmail(session.session?.user?.email || null);
      resetPhoneChange();
      if (emailPending) {
        setPhoneNote(
          'تم تحديث رقمك في ملفك. لتغيير بريد الدخول إلى الرقم الجديد يحتاج المسؤول تأكيد التغيير من لوحة Supabase؛ أدخلي رقمك السابق عند تسجيل الدخول حتى ذلك الحين.',
        );
      }
      setPhoneSent(null);
    } catch (err) {
      setPhoneError(err instanceof Error ? err.message : 'تعذر التحقق. حاولي مرة أخرى.');
    } finally {
      setPhoneVerifying(false);
    }
  };

  return (
    <section className="favorites-page account-page" aria-labelledby="account-title">
      <div className="favorites-head">
        <div>
          <h1 id="account-title">حسابي</h1>
          <p className="favorites-count">
            {isCustomer ? 'طلباتك وسجل حالتها.' : 'سجّلي الدخول برقم هاتفك وكلمة المرور.'}
          </p>
        </div>
      </div>

      {!supabase ? (
        <div className="empty-state">
          <p>حساب العميلة يحتاج إعداد Supabase. راجعي ملف SETUP.md.</p>
        </div>
      ) : !isCustomer ? (
        <form className="account-login" onSubmit={submit}>
          <label>
            رقم الهاتف
            <input
              type="tel"
              dir="ltr"
              required
              value={phone}
              onChange={(e) => setPhone(e.target.value)}
              placeholder="0780…"
            />
          </label>
          <label>
            كلمة المرور
            <input
              type="password"
              required
              value={password}
              onChange={(e) => setPassword(e.target.value)}
            />
          </label>
          {error && <p className="account-error" role="alert">{error}</p>}
          <button className="button dark" type="submit" disabled={busy}>
            {busy ? 'جارٍ الدخول…' : 'تسجيل الدخول'}
          </button>
        </form>
      ) : (
        <>
          <div className="account-card">
            <div>
              <span>الاسم</span>
              <b>{name || '—'}</b>
              <button
                type="button"
                className="account-name-edit"
                aria-expanded={nameEditing}
                onClick={() => {
                  setNameEditing((v) => !v);
                  setNameSaved(false);
                  setNameError('');
                }}
              >
                <Pencil size={14} aria-hidden="true" /> تعديل الاسم
              </button>
            </div>
            <div>
              <span>رقم الهاتف</span>
              <b dir="ltr">{displayPhone || '—'}</b>
              <button
                type="button"
                className="account-name-edit"
                aria-expanded={phoneEditing}
                onClick={() => {
                  setPhoneEditing((v) => !v);
                  resetPhoneChange();
                }}
              >
                <Pencil size={14} aria-hidden="true" /> تعديل الرقم
              </button>
            </div>
            <div>
              <span>عدد الطلبات</span>
              <b>{pieceCount(orders.length)}</b>
            </div>
          </div>

          <div className="account-quick-links">
            <button
              type="button"
              className="button outline"
              onClick={() => setAddressesOpen(true)}
            >
              <MapPin size={16} aria-hidden="true" /> عناويني
            </button>
          </div>

          {nameEditing && (
            <form className="account-name-form" onSubmit={saveName}>
              <label>
                الاسم الجديد
                <input
                  required
                  minLength={3}
                  value={nameDraft}
                  onChange={(e) => {
                    setNameDraft(e.target.value);
                    if (nameError) setNameError('');
                    if (nameSaved) setNameSaved(false);
                  }}
                  placeholder="الاسم كما تريدين أن يظهر في طلباتك"
                />
              </label>
              {nameError && <p className="account-error" role="alert">{nameError}</p>}
              {nameSaved && !nameError && (
                <p className="account-name-saved" role="status">
                  <CheckCircle2 size={16} /> تم حفظ الاسم؛ سيظهر في طلباتك الجديدة.
                </p>
              )}
              <button className="button dark" type="submit" disabled={nameSaving}>
                {nameSaving ? 'جارٍ الحفظ…' : 'حفظ الاسم'}
              </button>
            </form>
          )}

          {phoneEditing && (
            <form className="account-name-form" onSubmit={phoneSent ? verifyPhoneChange : requestPhoneChange}>
              {!phoneSent ? (
                <>
                  <label>
                    رقم الهاتف الجديد
                    <input
                      type="tel"
                      dir="ltr"
                      required
                      value={newPhone}
                      onChange={(e) => {
                        setNewPhone(e.target.value);
                        if (phoneError) setPhoneError('');
                      }}
                      placeholder="07xxxxxxxxx"
                    />
                  </label>
                  {phoneError && <p className="account-error" role="alert">{phoneError}</p>}
                  <button className="button dark" type="submit" disabled={phoneSending}>
                    {phoneSending ? 'جارٍ الإرسال…' : 'إرسال رمز التحقق'}
                  </button>
                  <span className="review-hint">سيصلك رمز من ستة أرقام؛ أرسليه لنفسك عبر واتساب من الرقم الجديد لتأكيد ملكيته.</span>
                </>
              ) : (
                <>
                  <p className="account-name-saved" role="status">
                    تم إنشاء الرمز: <b dir="ltr">{phoneSent.code}</b>
                  </p>
                  <a
                    className="button outline"
                    href={`https://wa.me/964${phoneSent.phone.replace(/^0/, '')}?text=${encodeURIComponent(
                      `رمز التحقق لتغيير رقم حسابي في AT SILVER: ${phoneSent.code}`,
                    )}`}
                    target="_blank"
                    rel="noreferrer"
                  >
                    <MessageCircle size={16} /> أرسلي الرمز لنفسك عبر واتساب
                  </a>
                  <label>
                    رمز التحقق
                    <input
                      dir="ltr"
                      required
                      inputMode="numeric"
                      maxLength={6}
                      value={phoneCode}
                      onChange={(e) => {
                        setPhoneCode(e.target.value.replace(/\D/g, ''));
                        if (phoneError) setPhoneError('');
                      }}
                      placeholder="------"
                    />
                  </label>
                  {phoneError && <p className="account-error" role="alert">{phoneError}</p>}
                  <button className="button dark" type="submit" disabled={phoneVerifying}>
                    {phoneVerifying ? 'جارٍ التحقق…' : 'تأكيد الرقم'}
                  </button>
                  <button
                    type="button"
                    className="account-name-edit"
                    onClick={() => {
                      setPhoneSent(null);
                      setPhoneError('');
                    }}
                  >
                    طلب رمز جديد
                  </button>
                </>
              )}
            </form>
          )}

          {phoneNote && (
            <p className="account-phone-note" role="status">{phoneNote}</p>
          )}

          <h2 className="account-orders-title">طلباتي السابقة</h2>

          {loadingOrders ? (
            <div className="empty-state">
              <p role="status">جارٍ تحميل الطلبات…</p>
            </div>
          ) : ordersError ? (
            <div className="empty-state">
              <p>{ordersError}</p>
            </div>
          ) : orders.length ? (
            <div className="account-orders">
              {orders.map((o) => {
                const status = ORDER_STATUS[o.status];
                const isOpen = expanded === o.order_number;
                return (
                  <article className="account-order" key={o.order_number}>
                    <div className="account-order-main">
                      <div>
                        <b dir="ltr">{o.order_number}</b>
                        <small>{new Date(o.created_at).toLocaleDateString('ar-IQ')}</small>
                      </div>
                      {!pricesHiddenNow() && <b>{formatIQD(Number(o.total_iqd))}</b>}
                      <span className={`account-status ${status ? `is-${o.status}` : ''}`}>
                        {status?.label || o.status}
                      </span>
                      <div className="account-order-actions">
                        <button
                          type="button"
                          className="order-view"
                          aria-expanded={isOpen}
                          onClick={() => setExpanded(isOpen ? null : o.order_number)}
                        >
                          عرض التفاصيل
                        </button>
                        {(o.items || []).length > 0 && (
                          <button
                            type="button"
                            className="order-view"
                            onClick={() =>
                              onReorder(
                                (o.items || []).map((item) => ({
                                  product_id: item.product_id ?? null,
                                  product_name: item.product_name,
                                  quantity: Number(item.quantity) || 1,
                                })),
                              )
                            }
                          >
                            <RotateCcw size={14} aria-hidden="true" /> إعادة الطلب
                          </button>
                        )}
                        {o.status === 'new' && (
                          <button
                            type="button"
                            className="order-view order-cancel"
                            disabled={cancellingId === o.id}
                            onClick={() => void cancelOrder(o)}
                          >
                            {cancellingId === o.id ? 'جارٍ الإلغاء…' : 'إلغاء الطلب'}
                          </button>
                        )}
                      </div>
                    </div>
                    {cancelFeedback?.orderNumber === o.order_number && (
                      <p
                        className={
                          cancelFeedback.kind === 'ok'
                            ? 'account-name-saved order-feedback'
                            : 'account-error order-feedback'
                        }
                        role="status"
                      >
                        {cancelFeedback.text}
                      </p>
                    )}
                    {isOpen && (
                      <div className="account-order-details">
                        {o.governorate ? <p>التوصيل إلى: {o.governorate}</p> : null}
                        {(o.items || []).map((item) => (
                          <div className="detail-line" key={item.product_name}>
                            <span>
                              {item.product_name} × {item.quantity}
                            </span>
                            {!pricesHiddenNow() && <b>{formatIQD(Number(item.line_total_iqd))}</b>}
                          </div>
                        ))}
                      </div>
                    )}
                  </article>
                );
              })}
            </div>
          ) : (
            <div className="empty-state">
              <Package size={48} strokeWidth={1.2} aria-hidden="true" />
              <p>لا توجد طلبات مسجلة على حسابك بعد.</p>
            </div>
          )}

          <h2 className="account-orders-title">مفضلتي</h2>

          {favsLoading ? (
            <div className="empty-state">
              <p role="status">جارٍ تحميل المفضلة…</p>
            </div>
          ) : favsError ? (
            <div className="empty-state">
              <p>{favsError}</p>
            </div>
          ) : saved.length ? (
            <div className="product-grid">
              {saved.map((p) => (
                <ProductCard
                  key={p.id}
                  product={p}
                  favorite
                  compared={compareIds.includes(p.id)}
                  rating={ratings.get(p.id) || null}
                  onFav={() => void removeAccountFav(p.id)}
                  onCompare={() => onCompare(p.id)}
                  onOpen={() => onOpen(p)}
                  onAdd={() => onAdd(p)}
                />
              ))}
            </div>
          ) : (
            <div className="favorites-empty">
              <Heart size={64} strokeWidth={1.2} aria-hidden="true" />
              <h2>لم تحفظي أي قطعة بعد</h2>
              <p>اضغطي على القلب في أي بطاقة منتج لحفظها هنا، وستبقى مفضلتك معك على كل جهاز تسجّلين منه.</p>
            </div>
          )}

          <div className="account-notify">
            <div className="account-notify-copy">
              <b>تذكير واتساب بحالة الطلب</b>
              <span>
                نُجهّز للإدارة رسالة جاهزة بحالة طلبك عند تغيّرها. لا إرسال تلقائي؛ الإدارة ترسلها يدوياً
                عند الحاجة.
              </span>
              {notifyError && <p className="account-error" role="alert">{notifyError}</p>}
            </div>
            <label className="notify-toggle">
              <input
                type="checkbox"
                checked={whatsappUpdates}
                disabled={notifySaving}
                onChange={() => void toggleWhatsappUpdates()}
              />
              <span aria-hidden="true" />
            </label>
          </div>

          <button className="button outline account-signout" onClick={signOut}>
            <LogOut size={16} /> تسجيل الخروج
          </button>
        </>
      )}
    </section>
  );
}
