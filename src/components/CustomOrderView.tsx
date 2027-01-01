import { useState, type FormEvent } from 'react';
import { AlertCircle, ArrowLeft, CheckCircle2, MessageCircle } from 'lucide-react';
import { supabase } from '../lib/supabase';
import { compressImageFile } from '../lib/images';
import { isIraqiPhone, normalizeIraqiPhone } from '../lib/commerce.js';

interface CustomOrderViewProps {
  waLink: (text: string) => string;
  storeName: string;
  onShop: () => void;
}

export default function CustomOrderView({ waLink, storeName, onShop }: CustomOrderViewProps) {
  const [name, setName] = useState('');
  const [phone, setPhone] = useState('');
  const [description, setDescription] = useState('');
  const [budget, setBudget] = useState('');
  const [imageFile, setImageFile] = useState<File | null>(null);
  const [imagePreview, setImagePreview] = useState('');
  const [imageError, setImageError] = useState('');
  const [formError, setFormError] = useState('');
  const [sending, setSending] = useState(false);
  const [sent, setSent] = useState<{ name: string; description: string } | null>(null);

  const pickImage = (file: File | undefined) => {
    setImageError('');
    if (!file) {
      setImageFile(null);
      setImagePreview('');
      return;
    }
    if (!['image/jpeg', 'image/png', 'image/webp'].includes(file.type)) {
      setImageError('الصيغ المقبولة JPG وPNG وWebP.');
      return;
    }
    if (file.size > 5 * 1024 * 1024) {
      setImageError('الحد الأقصى لحجم الصورة 5 ميغابايت.');
      return;
    }
    setImageFile(file);
    setImagePreview(URL.createObjectURL(file));
  };

  const submit = async (e: FormEvent) => {
    e.preventDefault();
    if (sending) return;
    setFormError('');
    const cleanName = name.trim();
    const cleanPhone = normalizeIraqiPhone(phone);
    const cleanDescription = description.trim();
    if (cleanName.length < 2) {
      setFormError('أدخلي اسمك.');
      return;
    }
    if (!isIraqiPhone(cleanPhone)) {
      setFormError('أدخلي رقم هاتف عراقي صحيح يبدأ بـ 07.');
      return;
    }
    if (cleanDescription.length < 10) {
      setFormError('اكتبي وصفاً أوضح للتصميم (10 أحرف على الأقل).');
      return;
    }
    let budgetValue: number | null = null;
    const budgetRaw = budget.trim();
    if (budgetRaw) {
      const parsed = Number(budgetRaw);
      if (!Number.isFinite(parsed) || !Number.isInteger(parsed) || parsed < 0 || parsed > 100000000) {
        setFormError('أدخلي ميزانية صحيحة بالدينار أو اتركي الحقل فارغاً.');
        return;
      }
      budgetValue = parsed;
    }
    if (!supabase) {
      setFormError('إرسال الطلب يحتاج إلى اتصال بقاعدة بيانات المتجر.');
      return;
    }
    setSending(true);
    try {
      let imageUrl: string | null = null;
      if (imageFile) {
        const upload = await compressImageFile(imageFile, 1200, 0.8);
        const ext = upload.type === 'image/png' ? 'png' : upload.type === 'image/webp' ? 'webp' : 'jpg';
        const path = `${crypto.randomUUID()}.${ext}`;
        const { error: uploadError } = await supabase.storage
          .from('custom-requests')
          .upload(path, upload, { upsert: false, contentType: upload.type });
        if (uploadError) throw uploadError;
        imageUrl = supabase.storage.from('custom-requests').getPublicUrl(path).data.publicUrl;
      }
      const { error } = await supabase.from('custom_requests').insert({
        customer_name: cleanName,
        phone: cleanPhone,
        description: cleanDescription,
        budget_iqd: budgetValue,
        image_url: imageUrl,
      });
      if (error) throw error;
      setSent({ name: cleanName, description: cleanDescription });
    } catch (err) {
      setFormError(err instanceof Error ? err.message : 'تعذر إرسال الطلب. حاولي مرة أخرى.');
    } finally {
      setSending(false);
    }
  };

  const reset = () => {
    setSent(null);
    setName('');
    setPhone('');
    setDescription('');
    setBudget('');
    setImageFile(null);
    setImagePreview('');
    setImageError('');
    setFormError('');
  };

  return (
    <section className="favorites-page offers-page gift-page custom-order-page" aria-labelledby="custom-order-title">
      <div className="favorites-head">
        <div>
          <h1 id="custom-order-title">صمّمي قطعتك الخاصة</h1>
          <p className="gift-lead">
            أخبرينا بالتصميم الذي تتخيلينه، وسنتواصل معك لمناقشة التفاصيل والمدة والسعر.
          </p>
        </div>
      </div>
      {sent ? (
        <div className="custom-order-success" role="status">
          <CheckCircle2 size={56} strokeWidth={1.3} aria-hidden="true" />
          <h2>وصل طلبك، شكراً {sent.name}</h2>
          <p>سنتواصل معك عبر واتساب على الرقم الذي أدخلتيه لمناقشة التصميم.</p>
          <a
            className="button dark"
            href={waLink(
              `مرحباً ${storeName}، أرسلتُ طلب تصميم خاص باسم ${sent.name}.\n${sent.description}`,
            )}
            target="_blank"
            rel="noreferrer"
          >
            <MessageCircle size={17} /> تأكيد الطلب عبر واتساب
          </a>
          <button type="button" className="button outline" onClick={reset}>
            إرسال طلب آخر
          </button>
        </div>
      ) : (
        <form className="custom-order-form" onSubmit={submit} noValidate>
          <div className="form-row">
            <label>
              الاسم
              <input
                type="text"
                name="name"
                autoComplete="name"
                value={name}
                onChange={(e) => setName(e.target.value)}
                required
              />
            </label>
            <label>
              رقم الهاتف
              <input
                type="tel"
                name="phone"
                dir="ltr"
                inputMode="tel"
                autoComplete="tel"
                placeholder="07XXXXXXXXX"
                value={phone}
                onChange={(e) => setPhone(e.target.value)}
                required
              />
            </label>
          </div>
          <label>
            وصف التصميم
            <textarea
              name="description"
              rows={5}
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              placeholder="مثال: خاتم فضة عيار 925 بحجر أخضر وتصميم بسيط يناسب الإصبع الصغير"
              required
            />
            <small>اذكري نوع القطعة والمقاس والتفاصيل التي تحبينها.</small>
          </label>
          <label>
            الميزانية التقريبية (د.ع) — اختياري
            <input
              type="number"
              name="budget"
              min="0"
              max="100000000"
              step="1"
              inputMode="numeric"
              value={budget}
              onChange={(e) => setBudget(e.target.value)}
            />
          </label>
          <label>
            صورة مرجعية — اختياري
            <input
              type="file"
              accept="image/jpeg,image/png,image/webp"
              onChange={(e) => pickImage(e.target.files?.[0])}
            />
            <small>JPG أو PNG أو WebP حتى 5 ميغابايت.</small>
          </label>
          {imagePreview && (
            <img
              className="custom-order-preview"
              src={imagePreview}
              alt="معاينة الصورة المرجعية"
              width={180}
              height={180}
            />
          )}
          {imageError && (
            <span className="field-error" role="alert">
              {imageError}
            </span>
          )}
          {formError && (
            <div className="form-error" role="alert">
              <AlertCircle size={16} aria-hidden="true" /> {formError}
            </div>
          )}
          <button className="button dark" type="submit" disabled={sending}>
            {sending ? 'جارٍ إرسال الطلب...' : 'أرسلي الطلب'}
          </button>
          <button type="button" className="link-btn" onClick={onShop}>
            تسوقي القطع <ArrowLeft size={16} />
          </button>
        </form>
      )}
    </section>
  );
}
