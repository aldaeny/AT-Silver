import { useEffect, useState, type FormEvent } from 'react';
import { ArrowRight, MapPin, Pencil, Plus, Trash2 } from 'lucide-react';
import { governorates } from '../data';
import type { CustomerAddress } from '../types';
import { supabase } from '../lib/supabase';
import { isIraqiPhone, normalizeIraqiPhone } from '../lib/commerce.js';

type AddressForm = {
  name: string;
  phone: string;
  gov: string;
  city: string;
  address: string;
  isDefault: boolean;
};

interface AddressesViewProps {
  defaultName?: string;
  defaultPhone?: string;
  onBack: () => void;
}

export default function AddressesView({ defaultName = '', defaultPhone = '', onBack }: AddressesViewProps) {
  const [sessionUserId, setSessionUserId] = useState<string | null>(null);
  const [addresses, setAddresses] = useState<CustomerAddress[]>([]);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState('');
  const [formOpen, setFormOpen] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [form, setForm] = useState<AddressForm>({
    name: '',
    phone: '',
    gov: 'بغداد',
    city: '',
    address: '',
    isDefault: false,
  });
  const [formError, setFormError] = useState('');
  const [saving, setSaving] = useState(false);
  const [deletingId, setDeletingId] = useState<string | null>(null);
  const [defaultingId, setDefaultingId] = useState<string | null>(null);

  const loadAddresses = async () => {
    if (!supabase) {
      setLoading(false);
      setLoadError('عناوين التوصيل تحتاج إعداد Supabase.');
      return;
    }
    setLoading(true);
    setLoadError('');
    const { data, error } = await supabase
      .from('customer_addresses')
      .select('*')
      .order('is_default', { ascending: false })
      .order('created_at', { ascending: false });
    if (error) {
      setLoadError('تعذر تحميل العناوين. حاولي مرة أخرى.');
    } else {
      setAddresses((data || []) as CustomerAddress[]);
    }
    setLoading(false);
  };

  useEffect(() => {
    let alive = true;
    const init = async () => {
      if (!supabase) {
        setLoading(false);
        setLoadError('عناوين التوصيل تحتاج إعداد Supabase.');
        return;
      }
      const { data } = await supabase.auth.getSession();
      const userId = data.session?.user?.id || null;
      if (!alive) return;
      setSessionUserId(userId);
      if (!userId) {
        setLoading(false);
        setLoadError('سجّلي الدخول أولاً لحفظ عناوينك.');
        return;
      }
      await loadAddresses();
    };
    void init();
    return () => {
      alive = false;
    };
  }, []);

  const openNew = () => {
    setEditingId(null);
    setForm({
      name: defaultName.trim(),
      phone: defaultPhone.replace(/\D/g, ''),
      gov: 'بغداد',
      city: '',
      address: '',
      isDefault: addresses.length === 0,
    });
    setFormError('');
    setFormOpen(true);
  };

  const openEdit = (a: CustomerAddress) => {
    setEditingId(a.id);
    setForm({
      name: a.name,
      phone: a.phone,
      gov: governorates.includes(a.governorate) ? a.governorate : 'بغداد',
      city: a.city,
      address: a.address,
      isDefault: a.is_default,
    });
    setFormError('');
    setFormOpen(true);
  };

  const closeForm = () => {
    setFormOpen(false);
    setEditingId(null);
    setFormError('');
  };

  const saveAddress = async (e: FormEvent) => {
    e.preventDefault();
    if (!supabase || !sessionUserId || saving) return;
    const clean = {
      name: form.name.trim(),
      phone: normalizeIraqiPhone(form.phone),
      governorate: form.gov,
      city: form.city.trim(),
      address: form.address.trim(),
    };
    if (clean.name.length < 3) {
      setFormError('أدخلي اسماً من ثلاثة أحرف على الأقل.');
      return;
    }
    if (!isIraqiPhone(clean.phone)) {
      setFormError('أدخلي رقم هاتف عراقي صحيح يبدأ بـ 07.');
      return;
    }
    if (!governorates.includes(clean.governorate)) {
      setFormError('اختاري المحافظة.');
      return;
    }
    if (!clean.city) {
      setFormError('أدخلي المدينة أو القضاء.');
      return;
    }
    if (clean.address.length < 8) {
      setFormError('أدخلي عنواناً كاملاً من 8 أحرف على الأقل.');
      return;
    }
    if (!editingId && addresses.length >= 5) {
      setFormError('يمكنك حفظ 5 عناوين كحد أقصى.');
      return;
    }
    setSaving(true);
    setFormError('');
    try {
      const isDefault = form.isDefault || (!editingId && addresses.length === 0);
      if (isDefault) {
        const clearQuery = supabase
          .from('customer_addresses')
          .update({ is_default: false, updated_at: new Date().toISOString() })
          .eq('user_id', sessionUserId);
        const { error: clearError } = editingId
          ? await clearQuery.neq('id', editingId)
          : await clearQuery;
        if (clearError) throw clearError;
      }
      if (editingId) {
        const { error } = await supabase
          .from('customer_addresses')
          .update({
            ...clean,
            is_default: isDefault,
            updated_at: new Date().toISOString(),
          })
          .eq('id', editingId)
          .eq('user_id', sessionUserId);
        if (error) throw error;
      } else {
        const { error } = await supabase.from('customer_addresses').insert({
          user_id: sessionUserId,
          ...clean,
          is_default: isDefault,
        });
        if (error) throw error;
      }
      await loadAddresses();
      setFormOpen(false);
      setEditingId(null);
      setFormError('');
    } catch (err) {
      setFormError(err instanceof Error ? err.message : 'تعذر حفظ العنوان. حاولي مرة أخرى.');
    } finally {
      setSaving(false);
    }
  };

  const setDefaultAddress = async (a: CustomerAddress) => {
    if (!supabase || !sessionUserId || defaultingId || a.is_default) return;
    setDefaultingId(a.id);
    setLoadError('');
    try {
      const now = new Date().toISOString();
      const { error: clearError } = await supabase
        .from('customer_addresses')
        .update({ is_default: false, updated_at: now })
        .eq('user_id', sessionUserId);
      if (clearError) throw clearError;
      const { error } = await supabase
        .from('customer_addresses')
        .update({ is_default: true, updated_at: now })
        .eq('id', a.id)
        .eq('user_id', sessionUserId);
      if (error) throw error;
      await loadAddresses();
    } catch (err) {
      setLoadError(err instanceof Error ? err.message : 'تعذر تعيين العنوان الافتراضي.');
    } finally {
      setDefaultingId(null);
    }
  };

  const deleteAddress = async (a: CustomerAddress) => {
    if (!supabase || !sessionUserId || deletingId) return;
    if (!window.confirm('حذف هذا العنوان؟')) return;
    setDeletingId(a.id);
    setLoadError('');
    const { error } = await supabase
      .from('customer_addresses')
      .delete()
      .eq('id', a.id)
      .eq('user_id', sessionUserId);
    if (error) {
      setLoadError('تعذر حذف العنوان. حاولي مرة أخرى.');
    } else {
      await loadAddresses();
    }
    setDeletingId(null);
  };

  return (
    <section className="favorites-page addresses-page" aria-labelledby="addresses-title">
      <div className="favorites-head addresses-head">
        <div>
          <button type="button" className="addresses-back" onClick={onBack}>
            <ArrowRight size={16} aria-hidden="true" /> العودة إلى حسابي
          </button>
          <h1 id="addresses-title">عناويني</h1>
          <p className="favorites-count">احفظي عناوين التوصيل لتعبئتها بسرعة عند إتمام الطلب.</p>
        </div>
        {!loading && !loadError && addresses.length > 0 && !formOpen && (
          <button
            type="button"
            className="button dark"
            onClick={openNew}
            disabled={addresses.length >= 5}
            title={addresses.length >= 5 ? 'وصلت للحد الأقصى (5 عناوين)' : undefined}
          >
            <Plus size={17} /> إضافة عنوان
          </button>
        )}
      </div>

      {formOpen && (
        <form className="address-form" onSubmit={saveAddress}>
          <h2>{editingId ? 'تعديل العنوان' : 'إضافة عنوان جديد'}</h2>
          <label>
            الاسم الكامل
            <input
              required
              minLength={3}
              value={form.name}
              onChange={(e) => {
                setForm({ ...form, name: e.target.value });
                if (formError) setFormError('');
              }}
              placeholder="الاسم كما تحبين أن نناديك"
              autoComplete="name"
            />
          </label>
          <label>
            رقم الهاتف
            <input
              required
              type="tel"
              inputMode="tel"
              dir="ltr"
              value={form.phone}
              onChange={(e) => {
                setForm({ ...form, phone: e.target.value });
                if (formError) setFormError('');
              }}
              placeholder="07xxxxxxxxx"
              autoComplete="tel"
            />
          </label>
          <div className="address-form-row">
            <label>
              المحافظة
              <select value={form.gov} onChange={(e) => setForm({ ...form, gov: e.target.value })}>
                {governorates.map((g) => (
                  <option key={g}>{g}</option>
                ))}
              </select>
            </label>
            <label>
              المدينة أو القضاء
              <input
                required
                value={form.city}
                onChange={(e) => {
                  setForm({ ...form, city: e.target.value });
                  if (formError) setFormError('');
                }}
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
              onChange={(e) => {
                setForm({ ...form, address: e.target.value });
                if (formError) setFormError('');
              }}
              placeholder="الحي، الشارع، أقرب نقطة معروفة"
            />
          </label>
          <label className="address-default-check">
            <input
              type="checkbox"
              checked={form.isDefault}
              onChange={(e) => setForm({ ...form, isDefault: e.target.checked })}
            />
            <span>اجعليه العنوان الافتراضي</span>
          </label>
          {formError && (
            <p className="account-error" role="alert">
              {formError}
            </p>
          )}
          <div className="address-form-actions">
            <button className="button dark" type="submit" disabled={saving}>
              {saving ? 'جارٍ الحفظ…' : 'حفظ العنوان'}
            </button>
            <button className="button outline" type="button" onClick={closeForm} disabled={saving}>
              إلغاء
            </button>
          </div>
        </form>
      )}

      {loading ? (
        <div className="empty-state">
          <p role="status">جارٍ تحميل العناوين…</p>
        </div>
      ) : loadError ? (
        <div className="empty-state">
          <p>{loadError}</p>
          {sessionUserId && (
            <button type="button" className="button outline" onClick={() => void loadAddresses()}>
              إعادة المحاولة
            </button>
          )}
        </div>
      ) : addresses.length === 0 ? (
        <div className="favorites-empty">
          <MapPin size={56} strokeWidth={1.2} aria-hidden="true" />
          <h2>لا توجد عناوين محفوظة</h2>
          <p>أضيفي عنوان توصيل ليظهر كزر سريع عند إتمام الطلب.</p>
          {!formOpen && (
            <button type="button" className="button dark" onClick={openNew}>
              إضافة أول عنوان <Plus size={16} />
            </button>
          )}
        </div>
      ) : (
        <div className="address-list">
          {addresses.map((a) => (
            <article className="address-card" key={a.id}>
              <div className="address-card-head">
                <div>
                  <b>{a.name}</b>
                  <span dir="ltr">{a.phone}</span>
                </div>
                {a.is_default && <span className="address-default-badge">الافتراضي</span>}
              </div>
              <p className="address-card-text">
                {a.governorate}، {a.city}، {a.address}
              </p>
              <div className="address-card-actions">
                {!a.is_default && (
                  <button
                    type="button"
                    className="order-view"
                    disabled={defaultingId === a.id}
                    onClick={() => void setDefaultAddress(a)}
                  >
                    {defaultingId === a.id ? 'جارٍ التعيين…' : 'تعيين كافتراضي'}
                  </button>
                )}
                <button type="button" className="order-view" onClick={() => openEdit(a)}>
                  <Pencil size={14} aria-hidden="true" /> تعديل
                </button>
                <button
                  type="button"
                  className="order-view address-delete"
                  disabled={deletingId === a.id}
                  onClick={() => void deleteAddress(a)}
                >
                  <Trash2 size={14} aria-hidden="true" /> {deletingId === a.id ? 'جارٍ الحذف…' : 'حذف'}
                </button>
              </div>
            </article>
          ))}
        </div>
      )}
    </section>
  );
}
