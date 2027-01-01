import { useEffect, useState } from 'react';
import { Facebook, Eye, Instagram, Mail, MapPin, Phone } from 'lucide-react';
import { supabase } from '../lib/supabase';
import { formatCount } from '../data';

interface FooterProps {
  instagramUrl: string;
  facebookUrl: string;
  phone: string;
  waLink: (text: string) => string;
  jump: (id: string) => void;
  openFavorites: () => void;
  favPage: boolean;
  setAdmin: (admin: boolean) => void;
  setFavPage: (favPage: boolean) => void;
  setPoliciesPage: (policiesPage: boolean) => void;
  history: History;
  setOnlyNew: (onlyNew: boolean) => void;
  openPolicies: () => void;
  policiesPage: boolean;
  openFaq: () => void;
  faqPage: boolean;
  openAccount: () => void;
  accountPage: boolean;
  openTrack: () => void;
  trackPage: boolean;
  openOffers: () => void;
  offersPage: boolean;
  openNewArrivals: () => void;
  newArrivalsPage: boolean;
  openGiftFinder: () => void;
  giftFinderPage: boolean;
  openCustomOrder: () => void;
  customOrderPage: boolean;
  openCollections: () => void;
  collectionsPage: boolean;
  openReviews: () => void;
  reviewsPage: boolean;
  openBestSellers: () => void;
  bestSellersPage: boolean;
  openCare: () => void;
  carePage: boolean;
}

export default function Footer({
  instagramUrl,
  facebookUrl,
  phone,
  waLink,
  jump,
  openFavorites,
  favPage,
  setAdmin,
  setFavPage,
  setPoliciesPage,
  history,
  setOnlyNew,
  openPolicies,
  policiesPage,
  openFaq,
  faqPage,
  openAccount,
  accountPage,
  openTrack,
  trackPage,
  openOffers,
  offersPage,
  openNewArrivals,
  newArrivalsPage,
  openGiftFinder,
  giftFinderPage,
  openCustomOrder,
  customOrderPage,
  openCollections,
  collectionsPage,
  openReviews,
  reviewsPage,
  openBestSellers,
  bestSellersPage,
  openCare,
  carePage,
}: FooterProps) {
  const [visits, setVisits] = useState<{ views: number; visitors: number } | null>(null);

  useEffect(() => {
    const client = supabase;
    if (!client) return;
    let alive = true;
    client
      .rpc('store_visits_stats')
      .then(({ data, error }) => {
        if (!alive || error || !data) return;
        setVisits({
          views: Math.max(0, Number(data.views) || 0),
          visitors: Math.max(0, Number(data.visitors) || 0),
        });
      });
    return () => {
      alive = false;
    };
  }, []);

  return (
    <footer id="contact" className="site-footer">
      <div className="footer-main">
        <div className="footer-brand">
          <a
            className="brand footer-brand-logo"
            href="#home"
            aria-label="AT SILVER، الرئيسية"
            onClick={(e) => {
              e.preventDefault();
              jump('home');
            }}
          >
            <img className="brand-logo" src="/at-silver-logo.png" alt="AT SILVER" width={1241} height={800} />
          </a>
          <p>إكسسوارات فضة إسترلينية عيار 925. توصيل إلى جميع محافظات العراق والدفع عند الاستلام.</p>
          <div className="socials">
            <a href={instagramUrl} target="_blank" rel="noreferrer" aria-label="إنستغرام">
              <Instagram size={17} />
            </a>
            <a href={facebookUrl} target="_blank" rel="noreferrer" aria-label="فيسبوك">
              <Facebook size={17} />
            </a>
            <a
              href={waLink('مرحباً AT SILVER، أود الاستفسار عن منتجاتكم.')}
              target="_blank"
              rel="noreferrer"
              aria-label="واتساب"
            >
              <Phone size={17} />
            </a>
          </div>
        </div>
        <div className="footer-col">
          <h3>تسوقي</h3>
          <button onClick={() => jump('shop')}>جميع القطع</button>
          <button onClick={() => jump('categories')}>التصنيفات</button>
          <button onClick={openOffers} aria-current={offersPage ? 'page' : undefined}>
            العروض
          </button>
          <button onClick={openNewArrivals} aria-current={newArrivalsPage ? 'page' : undefined}>
            وصل حديثاً
          </button>
          <button onClick={openBestSellers} aria-current={bestSellersPage ? 'page' : undefined}>
            الأكثر مبيعاً
          </button>
          <button onClick={openCollections} aria-current={collectionsPage ? 'page' : undefined}>
            مجموعات مختارة
          </button>
        </div>
        <div className="footer-col">
          <h3>اكتشفي</h3>
          <button onClick={openGiftFinder} aria-current={giftFinderPage ? 'page' : undefined}>
            هدية بمناسبة
          </button>
          <button onClick={openCustomOrder} aria-current={customOrderPage ? 'page' : undefined}>
            تصميم خاص
          </button>
          <button onClick={() => jump('story')}>قصتنا</button>
          <button onClick={openReviews} aria-current={reviewsPage ? 'page' : undefined}>
            آراء العميلات
          </button>
          <button onClick={openCare} aria-current={carePage ? 'page' : undefined}>
            العناية بالفضة
          </button>
          <button onClick={openFaq} aria-current={faqPage ? 'page' : undefined}>
            الأسئلة الشائعة
          </button>
          <button onClick={openPolicies} aria-current={policiesPage ? 'page' : undefined}>
            السياسات
          </button>
        </div>
        <div className="footer-col">
          <h3>حسابي</h3>
          <button onClick={openFavorites} aria-current={favPage ? 'page' : undefined}>
            المفضلة
          </button>
          <button onClick={openAccount} aria-current={accountPage ? 'page' : undefined}>
            حسابي
          </button>
          <button onClick={openTrack} aria-current={trackPage ? 'page' : undefined}>
            تتبّع الطلب
          </button>
        </div>
        <div className="footer-col">
          <h3>تواصلي معنا</h3>
          <a href={`tel:${phone}`} dir="ltr">
            {phone}
          </a>
          <a href="mailto:info@at-silver.store" dir="ltr">
            <Mail size={15} /> info@at-silver.store
          </a>
          <span>
            <MapPin size={15} /> العراق
          </span>
        </div>
      </div>
      <div className="footer-bottom">
        <span>© 2026 AT SILVER. جميع الحقوق محفوظة.</span>
        {visits && (visits.views > 0 || visits.visitors > 0) && (
          <span className="footer-visits" title="خلال آخر 30 يوماً">
            <Eye size={14} aria-hidden="true" /> المشاهدات: {formatCount(visits.views)} · الزوار:{' '}
            {formatCount(visits.visitors)}
          </span>
        )}
        <button
          onClick={() => {
            history.pushState({}, '', '/admin');
            setAdmin(true);
            setFavPage(false);
            setPoliciesPage(false);
          }}
        >
          دخول الإدارة
        </button>
      </div>
    </footer>
  );
}
