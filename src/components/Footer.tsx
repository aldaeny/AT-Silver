import { Facebook, Instagram, Mail, MapPin, Phone } from 'lucide-react';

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
  openReviews,
  reviewsPage,
  openBestSellers,
  bestSellersPage,
  openCare,
  carePage,
}: FooterProps) {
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
          <button onClick={openOffers} aria-current={offersPage ? 'page' : undefined}>
            العروض
          </button>
          <button onClick={openBestSellers} aria-current={bestSellersPage ? 'page' : undefined}>
            الأكثر مبيعاً
          </button>
          <button
            onClick={() => {
              setOnlyNew(true);
              jump('shop');
            }}
          >
            وصل حديثاً
          </button>
          <button onClick={() => jump('categories')}>التصنيفات</button>
          <button onClick={openFavorites} aria-current={favPage ? 'page' : undefined}>
            المفضلة
          </button>
        </div>
        <div className="footer-col">
          <h3>معلومات</h3>
          <button onClick={() => jump('story')}>قصتنا</button>
          <button onClick={openPolicies} aria-current={policiesPage ? 'page' : undefined}>
            السياسات
          </button>
          <button onClick={openFaq} aria-current={faqPage ? 'page' : undefined}>
            الأسئلة الشائعة
          </button>
          <button onClick={openCare} aria-current={carePage ? 'page' : undefined}>
            العناية بالفضة
          </button>
          <button onClick={openReviews} aria-current={reviewsPage ? 'page' : undefined}>
            آراء العميلات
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
