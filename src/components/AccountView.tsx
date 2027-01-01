import { useEffect, useRef, useState, type FormEvent } from 'react';
import { LogOut, Package, Pencil, CheckCircle2, MessageCircle, Heart, MapPin, RotateCcw, X } from 'lucide-react';
import { formatCount, formatIQD, pieceCount, pricesHiddenNow, type Product } from '../data';
import { ORDER_STATUS, type OrderItemRef } from '../types';
import { supabase } from '../lib/supabase';
import type { ProductVariant } from '../lib/variants';
import { isIraqiPhone, normalizeIraqiPhone } from '../lib/commerce.js';
import ProductCard, { formatStars, type RatingStat } from './ProductCard';
import AddressesView from './AddressesView';
import { useFocusTrap } from '../hooks/useFocusTrap';

const AUTH_DOMAIN = '@customers.atsilver';

const RETURN_STATUS_LABEL: Record<string, string> = {
  pending: 'قيد المراجعة',
  approved: 'مقبول',
  rejected: 'مرفوض',
};

const ORDER_STATUS_FILTERS = [
  { value: 'all', label: 'الكل' },
  { value: 'new', label: 'جديد' },
  { value: 'confirmed', label: 'مؤكد' },
  { value: 'shipped', label: 'مشحون' },
  { value: 'delivered', label: 'تم التوصيل' },
  { value: 'cancelled', label: 'ملغي' },
];

type ReturnRequestRow = {
  id: string;
  order_id?: string | null;
  order_number: string;
  request_type: 'return' | 'exchange';
  items: { product_id?: string | null; product_name: string; quantity: number }[];
  reason?: string | null;
  status: string;
  created_at?: string;
};

type ReturnDraftItem = {
  product_id: string | null;
  product_name: string;
  max: number;
  checked: boolean;
  qty: number;
};

type CustomerOrder = {
  id: string;
  order_number: string;
  status: string;
  payment_method?: string | null;
  payment_status?: string | null;
  total_iqd: number | string;
  created_at: string;
  governorate?: string | null;
  customer_name?: string | null;
  items?: {
    product_id?: string | null;
    product_name: string;
    quantity: number | string;
    variant_label?: string | null;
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
  onAdd: (product: Product, qty?: number, variant?: ProductVariant | null) => void;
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
  const [orderStatusFilter, setOrderStatusFilter] = useState('all');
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
  const [returnRequests, setReturnRequests] = useState<ReturnRequestRow[]>([]);
  const [returnOrder, setReturnOrder] = useState<CustomerOrder | null>(null);
  const [returnType, setReturnType] = useState<'return' | 'exchange'>('return');
  const [returnItems, setReturnItems] = useState<ReturnDraftItem[]>([]);
  const [returnReason, setReturnReason] = useState('');
  const [returnSubmitting, setReturnSubmitting] = useState(false);
  const [returnError, setReturnError] = useState('');
  const [returnFeedback, setReturnFeedback] = useState<{ orderNumber: string; text: string } | null>(null);
  const returnModalRef = useRef<HTMLDivElement>(null);

  useFocusTrap(Boolean(returnOrder), returnModalRef, () => setReturnOrder(null), 'button');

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

  const loadReturnRequests = async (userId: string) => {
    if (!supabase) return;
    const { data, error } = await supabase
      .from('return_requests')
      .select('id,order_id,order_number,request_type,items,reason,status,created_at')
      .eq('user_id', userId)
      .order('created_at', { ascending: false });
    if (!error && data) setReturnRequests(data as ReturnRequestRow[]);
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
        void loadReturnRequests(userId);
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
      void loadReturnRequests(userId);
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
    setReturnRequests([]);
    setReturnOrder(null);
    setReturnFeedback(null);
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

  const openReturn = (order: CustomerOrder) => {
    setReturnOrder(order);
    setReturnType('return');
    setReturnItems(
      (order.items || []).map((item) => ({
        product_id: item.product_id ?? null,
        product_name: item.product_name,
        max: Math.max(1, Number(item.quantity) || 1),
        checked: false,
        qty: 1,
      })),
    );
    setReturnReason('');
    setReturnError('');
  };

  const submitReturn = async (e: FormEvent) => {
    e.preventDefault();
    if (!supabase || !returnOrder || !sessionUserId || returnSubmitting) return;
    const selected = returnItems.filter((item) => item.checked);
    if (!selected.length) {
      setReturnError('اختاري قطعة واحدة على الأقل.');
      return;
    }
    setReturnSubmitting(true);
    setReturnError('');
    const { data, error } = await supabase
      .from('return_requests')
      .insert({
        user_id: sessionUserId,
        order_id: returnOrder.id,
        order_number: returnOrder.order_number,
        request_type: returnType,
        items: selected.map((item) => ({
          product_id: item.product_id,
          product_name: item.product_name,
          quantity: item.qty,
        })),
        reason: returnReason.trim() || null,
      })
      .select('id,order_id,order_number,request_type,items,reason,status,created_at')
      .single();
    setReturnSubmitting(false);
    if (error) {
      setReturnError('تعذر إرسال الطلب. حاولي مرة أخرى.');
      return;
    }
    const orderNumber = returnOrder.order_number;
    setReturnRequests((list) => [data as ReturnRequestRow, ...list]);
    setReturnOrder(null);
    setReturnFeedback({
      orderNumber,
      text: 'تم إرسال الطلب، وسيظهر قيد المراجعة بجانب الطلب.',
    });
  };

  // الاسم المحفوظ في الملف يظهر في بطاقة البيانات، وإلا اسم آخر طلب.
  const name = profileName.trim() || orders.find((o) => o.customer_name)?.customer_name || '';
  // الرقم المعروض: رقم الملف المتحقق منه، وإلا الرقم المُدخل عند الدخول.
  const displayPhone = profilePhone.trim() || phone;
  // القطع المحفوظة في مفضلة الحساب والمتوفرة في الكتالوج.
  const saved = products.filter((p) => accountFavs.includes(p.id));
  const visibleOrders =
    orderStatusFilter === 'all' ? orders : orders.filter((o) => o.status === orderStatusFilter);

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
            <>
              <div className="account-order-filters" role="group" aria-label="تصفية الطلبات حسب الحالة">
                {ORDER_STATUS_FILTERS.map((option) => (
                  <button
                    key={option.value}
                    type="button"
                    className={orderStatusFilter === option.value ? 'is-active' : ''}
                    aria-pressed={orderStatusFilter === option.value}
                    onClick={() => setOrderStatusFilter(option.value)}
                  >
                    {option.label}
                  </button>
                ))}
              </div>
              <p className="account-orders-summary" aria-live="polite">
                عرض {formatCount(visibleOrders.length)} من أصل {formatCount(orders.length)} طلب
              </p>
              {visibleOrders.length ? (
                <div className="account-orders">
                  {visibleOrders.map((o) => {
                const status = ORDER_STATUS[o.status];
                const isOpen = expanded === o.order_number;
                const returnReq = returnRequests.find(
                  (r) => (r.order_id && r.order_id === o.id) || r.order_number === o.order_number,
                );
                const canRequestReturn =
                  o.status === 'delivered' && (!returnReq || returnReq.status === 'rejected');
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
                      {o.payment_status === 'paid' && (
                        <span className="account-status is-delivered">مدفوع</span>
                      )}
                      {o.payment_status === 'pending_transfer' && (
                        <span className="account-status is-new">بانتظار تأكيد التحويل</span>
                      )}
                      {returnReq && (
                        <span className={`account-status return-status is-${returnReq.status}`}>
                          {returnReq.request_type === 'exchange' ? 'استبدال' : 'استرجاع'}:{' '}
                          {RETURN_STATUS_LABEL[returnReq.status] || returnReq.status}
                        </span>
                      )}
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
                                  variant_label: item.variant_label ?? null,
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
                        {canRequestReturn && (
                          <button type="button" className="order-view" onClick={() => openReturn(o)}>
                            طلب استرجاع أو استبدال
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
                    {returnFeedback?.orderNumber === o.order_number && (
                      <p className="account-name-saved order-feedback" role="status">
                        {returnFeedback.text}
                      </p>
                    )}
                    {isOpen && (
                      <div className="account-order-details">
                        {o.governorate ? <p>التوصيل إلى: {o.governorate}</p> : null}
                        {(o.items || []).map((item, itemIndex) => (
                          <div className="detail-line" key={`${item.product_name}-${item.variant_label || ''}-${itemIndex}`}>
                            <span>
                              {item.product_name}
                              {item.variant_label ? ` — ${item.variant_label}` : ''} × {item.quantity}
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
                <p className="account-order-empty">لا توجد طلبات بهذه الحالة.</p>
              )}
            </>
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
                  onAdd={(variant) => onAdd(p, 1, variant)}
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

          {returnOrder && (
            <div
              className="modal-scrim"
              role="presentation"
              onMouseDown={() => {
                if (!returnSubmitting) setReturnOrder(null);
              }}
            >
              <div
                className="return-modal"
                role="dialog"
                aria-modal="true"
                aria-labelledby="return-modal-title"
                ref={returnModalRef}
                onMouseDown={(e) => e.stopPropagation()}
              >
                <button
                  type="button"
                  className="modal-close icon-btn"
                  aria-label="إغلاق"
                  onClick={() => setReturnOrder(null)}
                >
                  <X size={20} aria-hidden="true" />
                </button>
                <h2 id="return-modal-title">طلب استرجاع أو استبدال</h2>
                <p className="return-modal-order">
                  الطلب: <b dir="ltr">{returnOrder.order_number}</b>
                </p>
                <form onSubmit={submitReturn}>
                  <div className="return-type-toggle" role="group" aria-label="نوع الطلب">
                    <button
                      type="button"
                      className={returnType === 'return' ? 'is-active' : ''}
                      aria-pressed={returnType === 'return'}
                      onClick={() => setReturnType('return')}
                    >
                      استرجاع
                    </button>
                    <button
                      type="button"
                      className={returnType === 'exchange' ? 'is-active' : ''}
                      aria-pressed={returnType === 'exchange'}
                      onClick={() => setReturnType('exchange')}
                    >
                      استبدال
                    </button>
                  </div>
                  <fieldset className="return-items">
                    <legend>اختاري القطع والكميات</legend>
                    {returnItems.length ? (
                      returnItems.map((item, index) => (
                        <div className="return-item-row" key={`${item.product_name}-${index}`}>
                          <label>
                            <input
                              type="checkbox"
                              checked={item.checked}
                              onChange={(e) =>
                                setReturnItems((list) =>
                                  list.map((row, i) =>
                                    i === index ? { ...row, checked: e.target.checked } : row,
                                  ),
                                )
                              }
                            />
                            <span>{item.product_name}</span>
                          </label>
                          <div className="return-qty">
                            <button
                              type="button"
                              aria-label="تقليل الكمية"
                              disabled={!item.checked || item.qty <= 1}
                              onClick={() =>
                                setReturnItems((list) =>
                                  list.map((row, i) =>
                                    i === index ? { ...row, qty: Math.max(1, row.qty - 1) } : row,
                                  ),
                                )
                              }
                            >
                              −
                            </button>
                            <span aria-live="polite">{item.qty}</span>
                            <button
                              type="button"
                              aria-label="زيادة الكمية"
                              disabled={!item.checked || item.qty >= item.max}
                              onClick={() =>
                                setReturnItems((list) =>
                                  list.map((row, i) =>
                                    i === index ? { ...row, qty: Math.min(row.max, row.qty + 1) } : row,
                                  ),
                                )
                              }
                            >
                              +
                            </button>
                            <small>من {item.max}</small>
                          </div>
                        </div>
                      ))
                    ) : (
                      <p className="account-error">لا توجد قطع في هذا الطلب.</p>
                    )}
                  </fieldset>
                  <label className="return-reason">
                    سبب الطلب (اختياري)
                    <textarea
                      rows={2}
                      maxLength={400}
                      value={returnReason}
                      onChange={(e) => setReturnReason(e.target.value)}
                      placeholder="اشرحي المشكلة باختصار"
                    />
                  </label>
                  {returnError && (
                    <p className="account-error" role="alert">
                      {returnError}
                    </p>
                  )}
                  <button className="button dark full" type="submit" disabled={returnSubmitting}>
                    {returnSubmitting ? 'جارٍ الإرسال…' : 'إرسال الطلب'}
                  </button>
                </form>
              </div>
            </div>
          )}
        </>
      )}
    </section>
  );
}
