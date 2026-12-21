import {
  useEffect,
  useLayoutEffect,
  useMemo,
  useRef,
  useState,
  type Dispatch,
  type FormEvent,
  type ReactNode,
  type SetStateAction,
} from 'react';
import {
  Menu, Search, ShoppingBag, Heart, ArrowLeft, Plus, Minus, X, SlidersHorizontal,
  Instagram, Facebook, Phone, MapPin, Check, ChevronDown, ArrowRight, Share2,
  ShieldCheck, Truck, Banknote, LogOut, Package, LayoutDashboard, Trash2,
  MessageCircle, CheckCircle2, AlertCircle,
} from 'lucide-react';
import { categories, demoProducts, formatCount, formatIQD, governorates, pieceCount, type Product } from './data';
import { policyTabs } from './policies';
import { gsap, ScrollTrigger, scrollToSection, scrollToTop, startSmoothScroll } from './lib/motion';
import { supabase } from './lib/supabase';

type CartLine = { product: Product; qty: number };
type Toast = { text: string; kind?: 'ok' | 'error' };
type StoreSettings = {
  announcement?: string;
  phone?: string;
  instagram_url?: string;
  facebook_url?: string;
  delivery_fees?: Record<string, number>;
  logo_url?: string;
  homepage_banners?: unknown[];
  store_name?: string;
};

type TrackHistoryEntry = {
  status: string;
  changed_at: string;
};

type TrackResult = {
  order_number: string;
  status: string;
  history: TrackHistoryEntry[];
};

const ORDER_STATUS: Record<string, string> = {
  new: 'جديد',
  confirmed: 'مؤكد',
  processing: 'قيد التجهيز',
  shipped: 'تم الشحن',
  delivered: 'تم التسليم',
  cancelled: 'ملغي',
};

const WA = '9647804221305';
const imageUrl = (p: Product) => p.images?.[0] || '/products/necklace-22.jpg';

function SearchBox({
  products,
  query,
  onQueryChange,
  onSelect,
}: {
  products: Product[];
  query: string;
  onQueryChange: (value: string) => void;
  onSelect: (product: Product) => void;
}) {
  const [open, setOpen] = useState(false);
  const [active, setActive] = useState(-1);
  const rootRef = useRef<HTMLDivElement>(null);
  const suggestions = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return [];
    return products.filter((p) => p.name.toLowerCase().includes(q));
  }, [products, query]);

  useEffect(() => {
    setActive(-1);
    if (!query.trim()) setOpen(false);
  }, [query]);

  useEffect(() => {
    const onOutside = (event: MouseEvent) => {
      if (!rootRef.current?.contains(event.target as Node)) {
        setOpen(false);
        setActive(-1);
      }
    };
    document.addEventListener('mousedown', onOutside);
    return () => document.removeEventListener('mousedown', onOutside);
  }, []);

  const close = () => {
    setOpen(false);
    setActive(-1);
  };

  const choose = (product: Product) => {
    onSelect(product);
    close();
  };

  const showList = open && suggestions.length > 0;

  return (
    <div className="search-wrap" ref={rootRef}>
      <div className="search-box" id="shop-search">
        <Search size={19} aria-hidden="true" />
        <input
          autoFocus
          role="combobox"
          aria-label="البحث في القطع"
          aria-expanded={showList}
          aria-controls={showList ? 'search-suggestions' : undefined}
          aria-autocomplete="list"
          aria-activedescendant={
            active >= 0 && suggestions[active]
              ? `search-suggestion-${suggestions[active].id}`
              : undefined
          }
          placeholder="ابحثي باسم القطعة أو وصفها"
          value={query}
          onFocus={() => setOpen(Boolean(query.trim()))}
          onChange={(e) => {
            onQueryChange(e.target.value);
            setOpen(true);
          }}
          onKeyDown={(e) => {
            if (!suggestions.length) return;
            if (e.key === 'ArrowDown') {
              e.preventDefault();
              setOpen(true);
              setActive((index) => (index < suggestions.length - 1 ? index + 1 : 0));
            } else if (e.key === 'ArrowUp') {
              e.preventDefault();
              setOpen(true);
              setActive((index) => (index > 0 ? index - 1 : suggestions.length - 1));
            } else if (e.key === 'Enter' && showList && active >= 0 && suggestions[active]) {
              e.preventDefault();
              choose(suggestions[active]);
            } else if (e.key === 'Escape') {
              close();
            }
          }}
        />
        {query && (
          <button
            type="button"
            aria-label="مسح البحث"
            onClick={() => {
              onQueryChange('');
              close();
            }}
          >
            <X size={18} />
          </button>
        )}
      </div>
      {showList && (
        <ul className="search-suggestions" id="search-suggestions" role="listbox" aria-label="اقتراحات البحث">
          {suggestions.map((p, index) => {
            const category = categories.find((c) => c.id === p.category_id) || p.category;
            return (
              <li key={p.id} role="presentation">
                <button
                  id={`search-suggestion-${p.id}`}
                  type="button"
                  role="option"
                  aria-selected={index === active}
                  tabIndex={-1}
                  className={`search-suggestion ${index === active ? 'is-active' : ''}`}
                  onClick={() => choose(p)}
                  onMouseEnter={() => setActive(index)}
                >
                  <span className="suggestion-info">
                    <b>{p.name}</b>
                    <small>{category?.name || 'فضة'}</small>
                  </span>
                  <span className="suggestion-price">{formatIQD(p.price_iqd)}</span>
                </button>
              </li>
            );
          })}
        </ul>
      )}
    </div>
  );
}

function App() {
  const [products, setProducts] = useState<Product[]>(supabase ? [] : demoProducts);
  const [dataError, setDataError] = useState('');
  const [storeSettings, setStoreSettings] = useState<StoreSettings | null>(null);
  const [cart, setCart] = useState<CartLine[]>(() => JSON.parse(localStorage.getItem('ats-cart') || '[]'));
  const [favorites, setFavorites] = useState<string[]>(() => JSON.parse(localStorage.getItem('ats-favs') || '[]'));
  const [cartOpen, setCartOpen] = useState(false);
  const [navOpen, setNavOpen] = useState(false);
  const [filtersOpen, setFiltersOpen] = useState(false);
  const [orderConfirmation, setOrderConfirmation] = useState('');
  const [whatsAppConfirmation, setWhatsAppConfirmation] = useState('');
  const [orderPhone, setOrderPhone] = useState('');
  const [orderDeliveryFee, setOrderDeliveryFee] = useState<number | null>(null);
  const [trackingOpen, setTrackingOpen] = useState(false);
  const [favPage, setFavPage] = useState(location.pathname === '/favorites');
  const [policiesPage, setPoliciesPage] = useState(location.pathname === '/policies');
  const [pendingSection, setPendingSection] = useState('');
  const [selected, setSelected] = useState<Product | null>(null);
  const [checkout, setCheckout] = useState(false);
  const [toast, setToast] = useState<Toast | null>(null);
  const [query, setQuery] = useState('');
  const [searchOpen, setSearchOpen] = useState(false);
  const [category, setCategory] = useState('all');
  const [sort, setSort] = useState('featured');
  const [onlyStock, setOnlyStock] = useState(false);
  const [onlyNew, setOnlyNew] = useState(false);
  const [maxPrice, setMaxPrice] = useState(300000);
  const [onlyFavs, setOnlyFavs] = useState(false);
  const [sizeFilter, setSizeFilter] = useState('all');
  const [loading, setLoading] = useState(Boolean(supabase));
  const [admin, setAdmin] = useState(location.pathname.startsWith('/admin'));
  const availableSizes = useMemo(
    () =>
      Array.from(
        new Set(
          products
            .map((p) => p.size?.trim())
            .filter((value): value is string => Boolean(value)),
        ),
      ).sort((a, b) => a.localeCompare(b, 'ar-IQ', { numeric: true })),
    [products],
  );

  useEffect(() => {
    if (sizeFilter !== 'all' && !availableSizes.includes(sizeFilter)) setSizeFilter('all');
  }, [availableSizes, sizeFilter]);

  useEffect(() => {
    localStorage.setItem('ats-cart', JSON.stringify(cart));
  }, [cart]);

  useEffect(() => {
    localStorage.setItem('ats-favs', JSON.stringify(favorites));
  }, [favorites]);

  const loadProducts = async () => {
    if (!supabase) return;
    setLoading(true);
    const { data, error } = await supabase
      .from('products')
      .select('*,category:categories(*)')
      .eq('is_active', true)
      .order('created_at', { ascending: false });
    if (error) setDataError('تعذر تحميل كتالوج المتجر. حاولي مرة أخرى.');
    else {
      setDataError('');
      setProducts((data || []) as Product[]);
    }
    setLoading(false);
  };

  useEffect(() => {
    if (!supabase) return;
    loadProducts();
    supabase
      .from('store_settings')
      .select('*')
      .eq('id', 1)
      .maybeSingle()
      .then(({ data }) => {
        if (data) setStoreSettings(data as StoreSettings);
      });
  }, []);

  useEffect(() => startSmoothScroll(), []);

  useEffect(() => {
    if (!toast) return;
    const timer = setTimeout(() => setToast(null), 3600);
    return () => clearTimeout(timer);
  }, [toast]);

  useEffect(() => {
    const onPop = () => {
      setAdmin(location.pathname.startsWith('/admin'));
      setFavPage(location.pathname === '/favorites');
      setPoliciesPage(location.pathname === '/policies');
    };
    window.addEventListener('popstate', onPop);
    return () => window.removeEventListener('popstate', onPop);
  }, []);

  useEffect(() => {
    if (admin) scrollToTop();
  }, [admin]);

  useEffect(() => {
    if (admin || favPage || policiesPage || !pendingSection) return;
    const id = pendingSection;
    setPendingSection('');
    scrollToSection(id);
  }, [admin, favPage, policiesPage, pendingSection]);

  const overlayOpen =
    cartOpen || checkout || Boolean(selected) || Boolean(orderConfirmation) || trackingOpen;
  useEffect(() => {
    document.body.style.overflow = overlayOpen ? 'hidden' : '';
    return () => {
      document.body.style.overflow = '';
    };
  }, [overlayOpen]);

  const filtered = useMemo(() => {
    const list = products.filter(
      (p) =>
        (category === 'all' || p.category_id === category) &&
        (!query || `${p.name} ${p.description}`.toLowerCase().includes(query.toLowerCase())) &&
        (!onlyStock || p.stock_quantity > 0) &&
        (!onlyNew || p.is_new) &&
        (sizeFilter === 'all' || p.size?.trim() === sizeFilter) &&
        (!onlyFavs || favorites.includes(p.id)) &&
        p.price_iqd <= maxPrice,
    );
    if (sort === 'low') list.sort((a, b) => a.price_iqd - b.price_iqd);
    if (sort === 'high') list.sort((a, b) => b.price_iqd - a.price_iqd);
    if (sort === 'new') list.sort((a, b) => Number(b.is_new) - Number(a.is_new));
    if (sort === 'featured') list.sort((a, b) => Number(b.is_featured) - Number(a.is_featured));
    return list;
  }, [products, category, query, onlyStock, onlyNew, sizeFilter, onlyFavs, favorites, maxPrice, sort]);

  const count = cart.reduce((n, l) => n + l.qty, 0);
  const subtotal = cart.reduce((n, l) => n + l.product.price_iqd * l.qty, 0);
  const deliveryFees = storeSettings?.delivery_fees || {};

  const notify = (text: string, kind: 'ok' | 'error' = 'ok') => setToast({ text, kind });

  const add = (p: Product, qty = 1) => {
    if (p.stock_quantity < 1) {
      notify('هذه القطعة غير متوفرة حالياً.', 'error');
      return;
    }
    setCart((lines) => {
      const old = lines.find((l) => l.product.id === p.id);
      const amount = Math.min(p.stock_quantity, (old?.qty || 0) + qty);
      return old
        ? lines.map((l) => (l.product.id === p.id ? { ...l, qty: amount } : l))
        : [...lines, { product: p, qty: amount }];
    });
    notify('أضيفت القطعة إلى الحقيبة.');
    setSelected(null);
  };

  const changeQty = (id: string, d: number) =>
    setCart((lines) =>
      lines.map((l) =>
        l.product.id === id
          ? { ...l, qty: Math.max(1, Math.min(l.product.stock_quantity, l.qty + d)) }
          : l,
      ),
    );

  const remove = (id: string) => setCart((lines) => lines.filter((l) => l.product.id !== id));

  const toggleFav = (id: string) =>
    setFavorites((f) => (f.includes(id) ? f.filter((x) => x !== id) : [...f, id]));

  const waNumber = storeSettings?.phone
    ? `964${String(storeSettings.phone).replace(/\D/g, '').replace(/^0/, '')}`
    : WA;
  const waLink = (text: string) => `https://wa.me/${waNumber}?text=${encodeURIComponent(text)}`;

  const jump = (id: string) => {
    setAdmin(false);
    setNavOpen(false);
    if (favPage || policiesPage) {
      setFavPage(false);
      setPoliciesPage(false);
      history.pushState({}, '', '/');
      setPendingSection(id);
      return;
    }
    scrollToSection(id);
  };

  const openFavorites = () => {
    setAdmin(false);
    setNavOpen(false);
    setFavPage(true);
    setPoliciesPage(false);
    if (location.pathname !== '/favorites') history.pushState({}, '', '/favorites');
    scrollToTop();
  };

  const openPolicies = () => {
    setAdmin(false);
    setNavOpen(false);
    setFavPage(false);
    setPoliciesPage(true);
    if (location.pathname !== '/policies') history.pushState({}, '', '/policies');
    scrollToTop();
  };

  const resetFilters = () => {
    setCategory('all');
    setOnlyStock(false);
    setOnlyNew(false);
    setOnlyFavs(false);
    setSizeFilter('all');
    setMaxPrice(300000);
  };

  if (admin)
    return (
      <Admin
        products={products}
        setProducts={setProducts}
        onBack={() => {
          history.pushState({}, '', '/');
          setAdmin(false);
          setFavPage(false);
          setPoliciesPage(false);
        }}
        onSettingsSaved={(next) => setStoreSettings(next)}
        notify={notify}
      />
    );

  const announcement =
    storeSettings?.announcement || 'توصيل إلى جميع محافظات العراق. الدفع عند الاستلام.';
  const instagramUrl = storeSettings?.instagram_url || 'https://www.instagram.com/a.t.silver/';
  const facebookUrl = storeSettings?.facebook_url || 'https://www.facebook.com/';
  const phone = storeSettings?.phone || '07804221305';

  return (
    <>
      <a className="skip-link" href="#main">تجاوز إلى المحتوى</a>
      {!supabase && (
        <div className="demo-warning">
          نسخة تجريبية. الأسعار والمخزون في هذه النسخة أمثلة وليست بيانات بيع فعلية.
        </div>
      )}
      {dataError && (
        <div className="demo-warning demo-warning-error" role="alert">
          <span>{dataError}</span>
          <button className="retry-btn" onClick={loadProducts}>إعادة التحميل</button>
        </div>
      )}

      <div className="announcement"><p>{announcement}</p></div>

      <header className="site-header">
        <div className="header-inner">
          <button
            className="icon-btn menu-toggle"
            aria-label={navOpen ? 'إغلاق القائمة' : 'فتح القائمة'}
            aria-expanded={navOpen}
            aria-controls="site-nav"
            onClick={() => setNavOpen((v) => !v)}
          >
            {navOpen ? <X size={22} /> : <Menu size={22} />}
          </button>
          <a
            className="brand"
            href="#home"
            aria-label="AT SILVER، الرئيسية"
            onClick={(e) => {
              e.preventDefault();
              jump('home');
            }}
          >
            <img className="brand-logo" src="/at-silver-logo.png" alt="AT SILVER" width={1241} height={800} />
          </a>
          <nav id="site-nav" className={`site-nav ${navOpen ? 'is-open' : ''}`} aria-label="التنقل الرئيسي">
            <button onClick={() => jump('home')}>الرئيسية</button>
            <button onClick={() => jump('categories')}>التصنيفات</button>
            <button onClick={() => jump('shop')}>القطع</button>
            <button onClick={openFavorites} aria-current={favPage ? 'page' : undefined}>المفضلة</button>
            <button
              onClick={() => {
                setOnlyNew(true);
                setCategory('all');
                jump('shop');
              }}
            >
              وصل حديثاً
            </button>
            <button onClick={() => jump('story')}>قصتنا</button>
            <button onClick={() => jump('contact')}>تواصلي معنا</button>
          </nav>
          <div className="header-actions">
            <button
              className="icon-btn"
              aria-label="البحث في المتجر"
              aria-expanded={searchOpen}
              aria-controls="shop-search"
              onClick={() => {
                setSearchOpen((v) => !v);
                jump('shop');
              }}
            >
              <Search size={20} />
            </button>
            <button
              className="bag-btn"
              aria-label={`الحقيبة، ${pieceCount(count)}`}
              onClick={() => {
                setCartOpen(true);
                setNavOpen(false);
              }}
            >
              <ShoppingBag size={20} />
              <span>الحقيبة</span>
              {count > 0 && <b>{formatCount(count)}</b>}
            </button>
          </div>
        </div>
      </header>

      <main id="main">
        {policiesPage ? (
          <PoliciesView waLink={waLink} />
        ) : favPage ? (
          <FavoritesView
            products={products}
            favorites={favorites}
            loading={loading}
            onFav={toggleFav}
            onOpen={setSelected}
            onAdd={add}
            onShop={() => jump('shop')}
            waLink={waLink}
          />
        ) : (
          <>
            <Hero onShop={() => jump('shop')} onCategories={() => jump('categories')} />

        <div className="trust-strip">
          <div className="trust-inner">
            <span><ShieldCheck />فضة إسترلينية عيار 925</span>
            <span><Truck />توصيل إلى جميع المحافظات</span>
            <span><Banknote />الدفع عند الاستلام</span>
            <span><MessageCircle />استفسار مباشر عبر واتساب</span>
          </div>
        </div>

        <section className="section categories" id="categories">
          <Reveal className="section-head">
            <h2>التصنيفات</h2>
            <button className="link-btn" onClick={() => jump('shop')}>
              كل القطع <ArrowLeft size={16} />
            </button>
          </Reveal>
          <Reveal className="category-grid">
            {categories.map((c) => {
              const total = products.filter((p) => p.category_id === c.id).length;
              return (
                <button
                  className="category-link"
                  key={c.id}
                  onClick={() => {
                    setCategory(c.id);
                    setOnlyNew(false);
                    jump('shop');
                  }}
                >
                  <span className="category-name">{c.name}</span>
                  <span className="category-meta">{loading ? 'جارٍ التحميل' : pieceCount(total)}</span>
                  <ArrowLeft size={18} className="category-arrow" />
                </button>
              );
            })}
          </Reveal>
        </section>

        <section className="section shop" id="shop">
          <Reveal className="section-head shop-head">
            <h2>القطع</h2>
            <div className="shop-tools">
              <button
                className="filter-toggle"
                aria-expanded={filtersOpen}
                aria-controls="filters"
                onClick={() => setFiltersOpen((v) => !v)}
              >
                <SlidersHorizontal size={16} /> تصفية
              </button>
              <label className="sort-select">
                <span>ترتيب</span>
                <select value={sort} onChange={(e) => setSort(e.target.value)}>
                  <option value="featured">المميزة أولاً</option>
                  <option value="new">الأحدث</option>
                  <option value="low">السعر: من الأقل</option>
                  <option value="high">السعر: من الأعلى</option>
                </select>
                <ChevronDown size={14} aria-hidden="true" />
              </label>
            </div>
          </Reveal>

          <div className="catalog-layout">
            <aside id="filters" className={`filters ${filtersOpen ? 'is-open' : ''}`} aria-label="تصفية القطع">
              <div className="filter-head">
                <span>تصفية</span>
                <button onClick={resetFilters}>إعادة الضبط</button>
              </div>
              <div className="filter-group">
                <h3>التصنيف</h3>
                <button className={category === 'all' ? 'is-active' : ''} onClick={() => setCategory('all')}>
                  جميع القطع
                </button>
                {categories.map((c) => (
                  <button
                    key={c.id}
                    className={category === c.id ? 'is-active' : ''}
                    onClick={() => setCategory(c.id)}
                  >
                    {c.name}
                  </button>
                ))}
              </div>
              {availableSizes.length > 0 && (
                <div className="filter-group">
                  <h3>المقاس</h3>
                  <div className="filter-select">
                    <select
                      aria-label="المقاس"
                      value={sizeFilter}
                      onChange={(e) => setSizeFilter(e.target.value)}
                    >
                      <option value="all">كل المقاسات</option>
                      {availableSizes.map((value) => (
                        <option key={value} value={value}>{value}</option>
                      ))}
                    </select>
                    <ChevronDown size={14} aria-hidden="true" />
                  </div>
                </div>
              )}
              <div className="filter-group">
                <h3>السعر الأقصى</h3>
                <input
                  aria-label="السعر الأقصى"
                  type="range"
                  min={50000}
                  max={300000}
                  step={10000}
                  value={maxPrice}
                  onChange={(e) => setMaxPrice(+e.target.value)}
                />
                <div className="range-label">
                  <span>{formatIQD(50000)}</span>
                  <span>{formatIQD(maxPrice)}</span>
                </div>
              </div>
              <div className="filter-group filter-checks">
                <label>
                  <input type="checkbox" checked={onlyStock} onChange={(e) => setOnlyStock(e.target.checked)} />
                  المتوفر فقط
                </label>
                <label>
                  <input type="checkbox" checked={onlyNew} onChange={(e) => setOnlyNew(e.target.checked)} />
                  وصل حديثاً
                </label>
                <label>
                  <input type="checkbox" checked={onlyFavs} onChange={(e) => setOnlyFavs(e.target.checked)} />
                  في المفضلة
                  {favorites.length > 0 && <span className="filter-count">{formatCount(favorites.length)}</span>}
                </label>
              </div>
            </aside>

            <div className="catalog-main">
              {searchOpen && (
                <SearchBox
                  products={products}
                  query={query}
                  onQueryChange={setQuery}
                  onSelect={(product) => setSelected(product)}
                />
              )}
              <p className="result-count" aria-live="polite">
                {loading ? 'جارٍ تحميل القطع…' : pieceCount(filtered.length)}
              </p>
              {loading && !products.length ? (
                <>
                  <p className="sr-only" role="status">جارٍ تحميل القطع…</p>
                  <div className="product-grid" aria-hidden="true">
                    {Array.from({ length: 6 }).map((_, index) => (
                      <div className="product-skeleton" key={index}>
                        <span className="skeleton-media" />
                        <span className="skeleton-line" />
                        <span className="skeleton-line short" />
                      </div>
                    ))}
                  </div>
                </>
              ) : filtered.length ? (
                <Reveal className="product-grid">
                  {filtered.map((p) => (
                    <ProductCard
                      key={p.id}
                      product={p}
                      favorite={favorites.includes(p.id)}
                      onFav={() => toggleFav(p.id)}
                      onOpen={() => setSelected(p)}
                      onAdd={() => add(p)}
                    />
                  ))}
                </Reveal>
              ) : (
                <div className="empty-state">
                  <p>
                    {onlyFavs
                      ? 'لا توجد قطع في المفضلة بعد.'
                      : products.length
                        ? 'لا توجد قطع تطابق التصفية الحالية.'
                        : 'لا توجد قطع منشورة حالياً.'}
                  </p>
                  {products.length ? (
                    <button
                      className="link-btn"
                      onClick={() => {
                        resetFilters();
                        setQuery('');
                      }}
                    >
                      عرض كل القطع
                    </button>
                  ) : (
                    <button className="link-btn" onClick={loadProducts}>إعادة التحميل</button>
                  )}
                </div>
              )}
            </div>
          </div>
        </section>

        <section className="story" id="story">
          <Reveal className="story-media">
            <img
              src="/products/necklace-24.jpg"
              alt="لقطة قريبة لقلادة فضية مرصعة"
              loading="lazy"
              width={928}
              height={1152}
            />
            <span className="media-note">من صور مجموعة القلادات</span>
          </Reveal>
          <Reveal className="story-copy">
            <h2>فضة إسترلينية<br />عيار 925</h2>
            <p>
              AT SILVER متجر عراقي للإكسسوارات الفضية بتصاميم إيطالية. نعرض لكل قطعة صورتها ووصفها وسعرها
              بالدينار العراقي، ويمكنك سؤالنا عن أي تفصيل قبل الطلب.
            </p>
            <dl className="story-facts">
              <div><dt>التوصيل</dt><dd>جميع محافظات العراق</dd></div>
              <div><dt>الدفع</dt><dd>نقداً عند الاستلام</dd></div>
            </dl>
            <button className="link-btn" onClick={() => jump('shop')}>
              تسوقي القطع <ArrowLeft size={16} />
            </button>
          </Reveal>
        </section>

        <section className="gift" id="gift">
          <Reveal className="gift-copy">
            <h2>تغليف الهدية</h2>
            <p>اسألينا قبل تأكيد الطلب عن تغليف الهدية وإضافة بطاقة. نؤكد لك ما هو متاح حسب القطعة.</p>
            <a
              className="button dark"
              href={waLink('مرحباً AT SILVER، أود الاستفسار عن تغليف الهدية وإضافة بطاقة.')}
              target="_blank"
              rel="noreferrer"
            >
              اسألي عن التغليف <ArrowLeft size={16} />
            </a>
          </Reveal>
          <Reveal className="gift-media">
            <img
              src="/gifts/gift-presentation.webp"
              alt="علبة هدية مع شريط وزهرة بيضاء"
              loading="lazy"
              width={1134}
              height={1387}
            />
          </Reveal>
        </section>

        <section className="follow-band">
          <Reveal className="follow-inner">
            <div>
              <h2>تابعينا على إنستغرام</h2>
              <p>صور القطع الجديدة تُنشر على الحساب أولاً.</p>
            </div>
            <a className="button sand" href={instagramUrl} target="_blank" rel="noreferrer">
              <Instagram size={18} /> <span dir="ltr">@a.t.silver</span>
            </a>
          </Reveal>
        </section>
          </>
        )}
      </main>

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
              <a href={instagramUrl} target="_blank" rel="noreferrer" aria-label="إنستغرام"><Instagram size={17} /></a>
              <a href={facebookUrl} target="_blank" rel="noreferrer" aria-label="فيسبوك"><Facebook size={17} /></a>
              <a href={waLink('مرحباً AT SILVER، أود الاستفسار عن منتجاتكم.')} target="_blank" rel="noreferrer" aria-label="واتساب"><Phone size={17} /></a>
            </div>
          </div>
          <div className="footer-col">
            <h3>تسوقي</h3>
            <button onClick={() => jump('shop')}>جميع القطع</button>
            <button
              onClick={() => {
                setOnlyNew(true);
                jump('shop');
              }}
            >
              وصل حديثاً
            </button>
            <button onClick={() => jump('categories')}>التصنيفات</button>
            <button onClick={openFavorites} aria-current={favPage ? 'page' : undefined}>المفضلة</button>
          </div>
          <div className="footer-col">
            <h3>معلومات</h3>
            <button onClick={() => jump('story')}>قصتنا</button>
            <button onClick={openPolicies} aria-current={policiesPage ? 'page' : undefined}>
              السياسات
            </button>
            <a href={waLink('مرحباً AT SILVER، لدي سؤال عن منتجاتكم.')} target="_blank" rel="noreferrer">
              الأسئلة الشائعة
            </a>
          </div>
          <div className="footer-col">
            <h3>تواصلي معنا</h3>
            <a href={`tel:${phone}`} dir="ltr">{phone}</a>
            <span><MapPin size={15} /> العراق</span>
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

      {cartOpen && (
        <>
          <div className="scrim" onClick={() => setCartOpen(false)} aria-hidden="true" />
          <aside className="drawer" role="dialog" aria-modal="true" aria-label="حقيبة التسوق">
            <div className="drawer-head">
              <h2>الحقيبة <span>{pieceCount(count)}</span></h2>
              <button className="icon-btn" aria-label="إغلاق الحقيبة" onClick={() => setCartOpen(false)}>
                <X size={20} />
              </button>
            </div>
            {cart.length ? (
              <>
                <div className="cart-lines" data-lenis-prevent>
                  {cart.map((l) => (
                    <div className="cart-line" key={l.product.id}>
                      <button
                        className="cart-image"
                        aria-label={`عرض ${l.product.name}`}
                        onClick={() => {
                          setSelected(l.product);
                          setCartOpen(false);
                        }}
                      >
                        <img src={imageUrl(l.product)} alt="" width={900} height={1200} />
                      </button>
                      <div className="cart-info">
                        <button
                          className="cart-name"
                          onClick={() => {
                            setSelected(l.product);
                            setCartOpen(false);
                          }}
                        >
                          {l.product.name}
                        </button>
                        <span className="cart-price">{formatIQD(l.product.price_iqd)}</span>
                        <div className="qty-control">
                          <button
                            aria-label="تقليل الكمية"
                            onClick={() => (l.qty === 1 ? remove(l.product.id) : changeQty(l.product.id, -1))}
                          >
                            <Minus size={14} />
                          </button>
                          <span>{formatCount(l.qty)}</span>
                          <button
                            aria-label="زيادة الكمية"
                            onClick={() => changeQty(l.product.id, 1)}
                            disabled={l.qty >= l.product.stock_quantity}
                          >
                            <Plus size={14} />
                          </button>
                        </div>
                      </div>
                      <button
                        className="remove-btn"
                        aria-label={`حذف ${l.product.name} من الحقيبة`}
                        onClick={() => remove(l.product.id)}
                      >
                        <Trash2 size={17} />
                      </button>
                    </div>
                  ))}
                </div>
                <div className="drawer-foot">
                  <div className="subtotal"><span>المجموع الفرعي</span><b>{formatIQD(subtotal)}</b></div>
                  <p className="drawer-note">تُحسب رسوم التوصيل حسب المحافظة عند إتمام الطلب.</p>
                  <button
                    className="button dark full"
                    onClick={() => {
                      setCheckout(true);
                      setCartOpen(false);
                    }}
                  >
                    إتمام الطلب <ArrowLeft size={17} />
                  </button>
                  <button className="continue-link" onClick={() => setCartOpen(false)}>متابعة التسوق</button>
                </div>
              </>
            ) : (
              <div className="empty-cart">
                <ShoppingBag size={36} aria-hidden="true" />
                <h3>الحقيبة فارغة</h3>
                <p>أضيفي قطعة من المتجر لتظهر هنا.</p>
                <button
                  className="button dark"
                  onClick={() => {
                    setCartOpen(false);
                    jump('shop');
                  }}
                >
                  تسوقي القطع <ArrowLeft size={16} />
                </button>
              </div>
            )}
          </aside>
        </>
      )}

      {selected && (
        <ProductModal
          key={selected.id}
          product={selected}
          products={products}
          onSelect={setSelected}
          onClose={() => setSelected(null)}
          onAdd={add}
          favorite={favorites.includes(selected.id)}
          onFav={() => toggleFav(selected.id)}
          waLink={waLink}
        />
      )}

      {checkout && (
        <Checkout
          cart={cart}
          subtotal={subtotal}
          deliveryFees={deliveryFees}
          onClose={() => setCheckout(false)}
          onOrder={async (data) => {
            if (!supabase) {
              const demoFee = Number(deliveryFees[data.gov] ?? deliveryFees.default) || 0;
              const giftLine = data.giftWrap
                ? `تغليف الهدية: نعم\n` +
                  (data.giftMessage ? `رسالة البطاقة: ${data.giftMessage}\n` : '')
                : '';
              const message =
                `مرحباً AT SILVER، أود إرسال طلب عبر واتساب.\n` +
                `الاسم: ${data.name}\nالهاتف: ${data.phone}\n` +
                `العنوان: ${data.gov}، ${data.city}، ${data.address}\n` +
                (data.coupon ? `كود الخصم: ${data.coupon}\n` : '') +
                giftLine +
                `\n` +
                cart.map((l) => `• ${l.product.name} × ${l.qty} بسعر ${formatIQD(l.product.price_iqd * l.qty)}`).join('\n') +
                `\n\nالإجمالي التقديري: ${formatIQD(subtotal + demoFee)}\nالدفع: نقداً عند الاستلام`;
              window.open(waLink(message), '_blank', 'noopener,noreferrer');
              notify('فُتح واتساب لإرسال الطلب. الطلب غير مسجل لعدم إعداد قاعدة البيانات.', 'error');
              return;
            }
            try {
              const { data: order, error } = await supabase.rpc('place_order', {
                p_customer_name: data.name,
                p_phone: data.phone,
                p_governorate: data.gov,
                p_city: data.city,
                p_address: data.address,
                p_notes: data.notes || null,
                p_items: cart.map((l) => ({ product_id: l.product.id, quantity: l.qty })),
                p_coupon_code: data.coupon || null,
                p_gift_wrap: data.giftWrap,
                p_gift_message: data.giftWrap ? data.giftMessage || null : null,
              });
              if (error) throw error;
              const orderNumber = order?.order_number || order;
              const savedDiscount = Number(order?.discount_iqd) || 0;
              const savedFee =
                order?.delivery_fee_iqd != null && Number.isFinite(Number(order.delivery_fee_iqd))
                  ? Number(order.delivery_fee_iqd)
                  : Number(deliveryFees[data.gov] ?? deliveryFees.default) || 0;
              const savedGiftWrap =
                typeof order?.gift_wrap === 'boolean' ? order.gift_wrap : data.giftWrap;
              const savedGiftMessage =
                typeof order?.gift_message === 'string'
                  ? order.gift_message
                  : data.giftWrap
                    ? data.giftMessage
                    : '';
              const orderTotal =
                order?.total_iqd != null && Number.isFinite(Number(order.total_iqd))
                  ? Number(order.total_iqd)
                  : subtotal - savedDiscount + savedFee;
              const message =
                `مرحباً AT SILVER، أرسلت طلباً برقم ${orderNumber}.\n` +
                `الاسم: ${data.name}\nالهاتف: ${data.phone}\n` +
                `العنوان: ${data.gov}، ${data.city}، ${data.address}\n\n` +
                cart.map((l) => `• ${l.product.name} × ${l.qty} بسعر ${formatIQD(l.product.price_iqd * l.qty)}`).join('\n') +
                (savedDiscount > 0 ? `\n\nالخصم: -${formatIQD(savedDiscount)}` : '') +
                (savedGiftWrap
                  ? `\n\nتغليف الهدية: نعم` +
                    (savedGiftMessage ? `\nرسالة البطاقة: ${savedGiftMessage}` : '')
                  : '') +
                `\n\nالإجمالي: ${formatIQD(orderTotal)}\nالدفع: نقداً عند الاستلام`;
              setCart([]);
              setCheckout(false);
              supabase
                .from('products')
                .select('*,category:categories(*)')
                .eq('is_active', true)
                .order('created_at', { ascending: false })
                .then(({ data: fresh }) => {
                  if (fresh) setProducts(fresh as Product[]);
                });
              setOrderPhone(data.phone);
              setOrderDeliveryFee(savedFee);
              setOrderConfirmation(String(orderNumber));
              setWhatsAppConfirmation(message);
              notify(`تم تسجيل طلبك. رقم الطلب: ${orderNumber}`);
            } catch (e) {
              let apiMessage = '';
              if (typeof e === 'object' && e !== null && 'message' in e) {
                const value = (e as { message?: unknown }).message;
                if (typeof value === 'string') apiMessage = value;
              }
              notify(
                apiMessage || (e instanceof Error ? e.message : 'تعذر تسجيل الطلب. حاولي مرة أخرى.'),
                'error',
              );
            }
          }}
        />
      )}

      {toast && (
        <div className={`toast ${toast.kind === 'error' ? 'toast-error' : ''}`} role="status">
          {toast.kind === 'error' ? <AlertCircle size={19} /> : <CheckCircle2 size={19} />} {toast.text}
        </div>
      )}

      {orderConfirmation && (
        <div
          className="modal-scrim"
          onMouseDown={() => {
            setOrderConfirmation('');
            setWhatsAppConfirmation('');
            setOrderDeliveryFee(null);
          }}
          role="presentation"
        >
          <div
            className="order-success"
            role="dialog"
            aria-modal="true"
            aria-labelledby="order-success-title"
            data-lenis-prevent
            onMouseDown={(e) => e.stopPropagation()}
          >
            <button
              className="modal-close icon-btn"
              aria-label="إغلاق"
              onClick={() => {
                setOrderConfirmation('');
                setWhatsAppConfirmation('');
                setOrderDeliveryFee(null);
              }}
            >
              <X size={20} />
            </button>
            <CheckCircle2 size={44} aria-hidden="true" />
            <h2 id="order-success-title">تم تسجيل الطلب</h2>
            <p>سيتصل بك فريق المتجر لتأكيد التوصيل والدفع عند الاستلام.</p>
            <div className="order-number">
              <span>رقم الطلب</span>
              <b dir="ltr">{orderConfirmation}</b>
            </div>
            <div className="order-success-fee">
              <span>رسوم التوصيل</span>
              <b>{orderDeliveryFee === null ? 'تُحدد عند التأكيد' : formatIQD(orderDeliveryFee)}</b>
            </div>
            <button className="track-link" onClick={() => setTrackingOpen(true)}>
              <Package size={17} /> تتبّع الطلب
            </button>
            <a className="button outline full" href={waLink(whatsAppConfirmation)} target="_blank" rel="noreferrer">
              <MessageCircle size={17} /> إرسال التفاصيل عبر واتساب
            </a>
            <button
              className="button dark full"
              onClick={() => {
                setOrderConfirmation('');
                setWhatsAppConfirmation('');
                setOrderDeliveryFee(null);
              }}
            >
              متابعة التسوق
            </button>
          </div>
        </div>
      )}

      {trackingOpen && (
        <OrderTracking
          initialNumber={orderConfirmation}
          initialPhone={orderPhone}
          onClose={() => setTrackingOpen(false)}
        />
      )}
    </>
  );
}

function ProductCard({
  product: p,
  favorite,
  onFav,
  onOpen,
  onAdd,
}: {
  product: Product;
  favorite: boolean;
  onFav: () => void;
  onOpen: () => void;
  onAdd: () => void;
}) {
  const cat = categories.find((c) => c.id === p.category_id);
  return (
    <article className="product-card">
      <div className="product-media">
        <button className="product-open" onClick={onOpen} aria-label={`عرض تفاصيل ${p.name}`}>
          <img src={imageUrl(p)} alt={p.name} loading="lazy" width={900} height={1200} />
        </button>
        {p.is_new && <span className="badge-new">جديد</span>}
        <button
          className={`fav-btn ${favorite ? 'is-fav' : ''}`}
          aria-pressed={favorite}
          aria-label={favorite ? 'إزالة من المفضلة' : 'إضافة إلى المفضلة'}
          onClick={onFav}
        >
          <Heart size={18} fill={favorite ? 'currentColor' : 'none'} />
        </button>
        {p.stock_quantity === 0 && <span className="sold-out">نفدت الكمية</span>}
        <button
          className="quick-add"
          disabled={!p.stock_quantity}
          onClick={onAdd}
          aria-label={p.stock_quantity ? `أضيفي ${p.name} إلى الحقيبة` : `${p.name} غير متوفر`}
        >
          <Plus size={19} />
        </button>
      </div>
      <div className="product-info">
        <span className="product-cat">{cat?.name || 'فضة'}</span>
        <h3 className="product-name"><button onClick={onOpen}>{p.name}</button></h3>
        <div className="product-price">
          <span>{formatIQD(p.price_iqd)}</span>
          {p.compare_at_iqd ? <del>{formatIQD(p.compare_at_iqd)}</del> : null}
        </div>
      </div>
    </article>
  );
}

function ProductModal({
  product: p,
  products,
  onSelect,
  onClose,
  onAdd,
  favorite,
  onFav,
  waLink,
}: {
  product: Product;
  products: Product[];
  onSelect: (p: Product) => void;
  onClose: () => void;
  onAdd: (p: Product, q?: number) => void;
  favorite: boolean;
  onFav: () => void;
  waLink: (s: string) => string;
}) {
  const [qty, setQty] = useState(1);
  const [zoom, setZoom] = useState(false);
  const [photo, setPhoto] = useState(0);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [onClose]);

  const category = categories.find((c) => c.id === p.category_id);
  const images = p.images?.length ? p.images : [imageUrl(p)];
  const related = products
    .filter((x) => x.category_id === p.category_id && x.id !== p.id)
    .sort(
      (a, b) =>
        Number(b.stock_quantity > 0) - Number(a.stock_quantity > 0) ||
        Number(b.is_featured) - Number(a.is_featured),
    )
    .slice(0, 4);

  return (
    <div className="modal-scrim" onMouseDown={onClose} role="presentation">
      <div
        className="product-modal"
        role="dialog"
        aria-modal="true"
        aria-labelledby="product-title"
        onMouseDown={(e) => e.stopPropagation()}
      >
        <button className="modal-close icon-btn" onClick={onClose} aria-label="إغلاق"><X size={20} /></button>
        <div className="modal-gallery">
          <button
            type="button"
            className={`modal-photo ${zoom ? 'is-zoomed' : ''}`}
            onClick={() => setZoom((z) => !z)}
            aria-label={zoom ? 'تصغير الصورة' : 'تكبير الصورة'}
          >
            <img src={images[photo] || imageUrl(p)} alt={p.name} width={900} height={1200} />
            <span className="zoom-hint">{zoom ? 'اضغطي للتصغير' : 'اضغطي للتكبير'}</span>
          </button>
          {images.length > 1 && (
            <div className="gallery-thumbs">
              {images.map((img, i) => (
                <button
                  type="button"
                  key={img + i}
                  className={photo === i ? 'is-active' : ''}
                  aria-label={`الصورة ${formatCount(i + 1)}`}
                  aria-pressed={photo === i}
                  onClick={() => {
                    setPhoto(i);
                    setZoom(false);
                  }}
                >
                  <img src={img} alt="" width={900} height={1200} />
                </button>
              ))}
            </div>
          )}
        </div>
        <div className="modal-info" data-lenis-prevent>
          <span className="modal-cat">{category?.name || 'فضة'}</span>
          <h2 id="product-title">{p.name}</h2>
          <div className="modal-price">
            <span>{formatIQD(p.price_iqd)}</span>
            {p.compare_at_iqd ? <del>{formatIQD(p.compare_at_iqd)}</del> : null}
          </div>
          <p className="modal-desc">{p.description}</p>
          <dl className="specs">
            <div><dt>المعدن</dt><dd>فضة إسترلينية 925</dd></div>
            <div><dt>المنشأ</dt><dd>{p.origin_verified ? 'إيطاليا، موثق' : 'غير موثق'}</dd></div>
            {typeof p.weight_g === 'number' && p.weight_g > 0 && (
              <div>
                <dt>الوزن</dt>
                <dd>
                  {new Intl.NumberFormat('ar-IQ', { maximumFractionDigits: 2 }).format(p.weight_g)} غرام
                </dd>
              </div>
            )}
            {p.size && p.size.trim() ? (
              <div><dt>المقاس</dt><dd>{p.size}</dd></div>
            ) : null}
            <div><dt>التوفر</dt><dd>{p.stock_quantity > 0 ? `متوفر، ${pieceCount(p.stock_quantity)}` : 'غير متوفر'}</dd></div>
            <div><dt>الرمز</dt><dd dir="ltr">{p.sku}</dd></div>
          </dl>
          <div className="modal-buy">
            <div className="qty-control qty-large">
              <button aria-label="تقليل الكمية" onClick={() => setQty(Math.max(1, qty - 1))}><Minus size={16} /></button>
              <span>{formatCount(qty)}</span>
              <button
                aria-label="زيادة الكمية"
                onClick={() => setQty(Math.min(p.stock_quantity, qty + 1))}
                disabled={qty >= p.stock_quantity}
              >
                <Plus size={16} />
              </button>
            </div>
            <button className="button dark" disabled={!p.stock_quantity} onClick={() => onAdd(p, qty)}>
              أضيفي إلى الحقيبة <ShoppingBag size={17} />
            </button>
            <button
              className={`favorite-btn ${favorite ? 'is-fav' : ''}`}
              aria-pressed={favorite}
              aria-label={favorite ? 'إزالة من المفضلة' : 'إضافة إلى المفضلة'}
              onClick={onFav}
            >
              <Heart size={20} fill={favorite ? 'currentColor' : 'none'} />
            </button>
          </div>
          <div className="modal-links">
            <a
              href={waLink(`مرحباً AT SILVER، أود الاستفسار عن ${p.name} (${p.sku}).`)}
              target="_blank"
              rel="noreferrer"
            >
              <MessageCircle size={17} /> استفسار عبر واتساب
            </a>
            <button
              onClick={async () => {
                try {
                  if (navigator.share) {
                    await navigator.share({ title: p.name, text: p.description, url: window.location.href });
                  } else {
                    await navigator.clipboard.writeText(window.location.href);
                  }
                } catch {
                  /* closed share sheet */
                }
              }}
            >
              <Share2 size={16} /> مشاركة
            </button>
          </div>
          <div className="product-promise">
            <span><ShieldCheck size={16} /> فضة 925</span>
            <span><Truck size={16} /> توصيل داخل العراق</span>
          </div>
          {related.length > 0 && (
            <div className="related">
              <h3>قد يعجبك أيضاً</h3>
              <div className="related-row">
                {related.map((r) => (
                  <button
                    key={r.id}
                    className="related-item"
                    onClick={() => onSelect(r)}
                    aria-label={`عرض ${r.name}`}
                  >
                    <img src={imageUrl(r)} alt="" loading="lazy" width={900} height={1200} />
                    <span>{r.name}</span>
                    <b>{formatIQD(r.price_iqd)}</b>
                  </button>
                ))}
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}

function Checkout({
  cart,
  subtotal,
  deliveryFees,
  onClose,
  onOrder,
}: {
  cart: CartLine[];
  subtotal: number;
  deliveryFees: Record<string, number>;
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
}) {
  const [loading, setLoading] = useState(false);
  const [form, setForm] = useState({ name: '', phone: '', gov: 'بغداد', city: '', address: '', notes: '' });
  const [giftWrap, setGiftWrap] = useState(false);
  const [giftMessage, setGiftMessage] = useState('');
  const deliveryFee = Number(deliveryFees[form.gov] ?? deliveryFees.default) || 0;
  const [phoneError, setPhoneError] = useState('');
  const [coupon, setCoupon] = useState('');
  const [couponCode, setCouponCode] = useState('');
  const [couponDiscount, setCouponDiscount] = useState<number | null>(null);
  const [couponError, setCouponError] = useState('');
  const [couponMessage, setCouponMessage] = useState('');
  const [checkingCoupon, setCheckingCoupon] = useState(false);
  const discount = couponDiscount ?? 0;
  const total = Math.max(0, subtotal - discount + deliveryFee);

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
    const phone = form.phone.replace(/[\s-]/g, '');
    if (!/^07[0-9]{9}$/.test(phone)) {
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
        role="dialog"
        aria-modal="true"
        aria-labelledby="checkout-title"
        onMouseDown={(e) => e.stopPropagation()}
      >
        <button className="modal-close icon-btn" aria-label="إغلاق" onClick={onClose}><X size={20} /></button>
        <div className="checkout-form" data-lenis-prevent>
          <h2 id="checkout-title">تفاصيل التوصيل</h2>
          <p className="checkout-intro">املئي البيانات وسنتصل بك لتأكيد الطلب. الدفع نقداً عند الاستلام.</p>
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
                  {governorates.map((g) => <option key={g}>{g}</option>)}
                </select>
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
            <button className="button dark full" disabled={loading}>
              {loading ? 'جارٍ تسجيل الطلب...' : <>تأكيد الطلب، {formatIQD(total)} <ArrowLeft size={17} /></>}
            </button>
            <p className="cod-note">
              <ShieldCheck size={15} /> الدفع نقداً عند الاستلام. تُحسب رسوم التوصيل حسب المحافظة.
            </p>
          </form>
        </div>
        <aside className="checkout-summary" aria-label="ملخص الطلب" data-lenis-prevent>
          <h3>ملخص الطلب</h3>
          {cart.map((l) => (
            <div className="summary-item" key={l.product.id}>
              <img src={imageUrl(l.product)} alt="" width={900} height={1200} />
              <span>{l.product.name} <small>× {formatCount(l.qty)}</small></span>
              <b>{formatIQD(l.product.price_iqd * l.qty)}</b>
            </div>
          ))}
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
          <div className="payment-label">
            <span>طريقة الدفع</span>
            <b>نقداً عند الاستلام</b>
          </div>
        </aside>
      </div>
    </div>
  );
}

type AdminProps = {
  products: Product[];
  setProducts: Dispatch<SetStateAction<Product[]>>;
  onBack: () => void;
  onSettingsSaved: (settings: StoreSettings) => void;
  notify: (text: string, kind?: 'ok' | 'error') => void;
};

function Admin({ products, setProducts, onBack, onSettingsSaved, notify }: AdminProps) {
  const [user, setUser] = useState<{ id: string } | null>(null);
  const [checking, setChecking] = useState(true);
  const [tab, setTab] = useState('overview');
  const [orders, setOrders] = useState<any[]>([]);
  const [editing, setEditing] = useState<Product | null>(null);
  const [lowStockOnly, setLowStockOnly] = useState(false);
  const [login, setLogin] = useState({ email: '', password: '' });
  const [loginError, setLoginError] = useState('');
  const [loading, setLoading] = useState(false);
  const [adminRole, setAdminRole] = useState(false);
  const [settings, setSettings] = useState<any>({
    store_name: 'AT SILVER',
    phone: '07804221305',
    instagram_url: 'https://www.instagram.com/a.t.silver/',
    facebook_url: 'https://www.facebook.com/',
    delivery_fees: Object.fromEntries(governorates.map((g) => [g, 0])),
    announcement: '',
    logo_url: '',
    homepage_banners: [],
  });

  useEffect(() => {
    const client = supabase;
    if (!client) {
      setChecking(false);
      return;
    }
    client.auth.getUser().then(async ({ data }) => {
      if (data.user) {
        const { data: profile } = await client
          .from('profiles')
          .select('role')
          .eq('id', data.user.id)
          .maybeSingle();
        if (profile?.role === 'admin') {
          setUser({ id: data.user.id });
          setAdminRole(true);
        }
      }
      setChecking(false);
    });
  }, []);

  useEffect(() => {
    if (!user || !supabase) return;
    supabase
      .from('orders')
      .select('*,order_items(*,products(name)),order_status_history(*)')
      .order('created_at', { ascending: false })
      .then(({ data }) => {
        if (data) setOrders(data);
      });
    supabase
      .from('store_settings')
      .select('*')
      .eq('id', 1)
      .maybeSingle()
      .then(({ data }) => {
        if (data) setSettings(data);
      });
  }, [user]);

  const signIn = async (e: FormEvent) => {
    e.preventDefault();
    if (!supabase) {
      setLoginError('لوحة الإدارة تحتاج إعداد Supabase. راجعي ملف SETUP.md.');
      return;
    }
    setLoading(true);
    const { data, error } = await supabase.auth.signInWithPassword(login);
    if (error) {
      setLoginError('تعذر تسجيل الدخول. تحققي من البريد وكلمة المرور.');
      setLoading(false);
      return;
    }
    const { data: profile } = await supabase
      .from('profiles')
      .select('role')
      .eq('id', data.user.id)
      .maybeSingle();
    if (profile?.role !== 'admin') {
      await supabase.auth.signOut();
      setLoginError('ليس لهذا الحساب صلاحية الإدارة.');
      setLoading(false);
      return;
    }
    setUser({ id: data.user.id });
    setAdminRole(true);
    setLoading(false);
  };

  const updateStatus = async (id: string, status: string) => {
    const { error } = await supabase!.from('orders').update({ status }).eq('id', id);
    if (error) {
      notify('تعذر تحديث حالة الطلب.', 'error');
      return;
    }
    setOrders((o) => o.map((x) => (x.id === id ? { ...x, status } : x)));
    notify('تم تحديث حالة الطلب.');
  };

  const saveProduct = async (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    const f = new FormData(e.currentTarget);
    const weightValue = String(f.get('weight') || '').trim();
    const weight = weightValue === '' ? null : Number(weightValue);
    if (weight !== null && (!Number.isFinite(weight) || weight <= 0)) {
      notify('أدخلي وزناً صحيحاً بالغرام.', 'error');
      return;
    }
    const sizeValue = String(f.get('size') || '').trim();
    const item = {
      name: String(f.get('name')),
      slug: String(f.get('slug') || f.get('name')).toLowerCase().replace(/[^a-z0-9\u0600-\u06ff]+/g, '-'),
      description: String(f.get('description')),
      price_iqd: Number(f.get('price')),
      stock_quantity: Number(f.get('stock')),
      category_id: String(f.get('category')),
      sku: String(f.get('sku')),
      is_featured: f.get('featured') === 'on',
      is_new: f.get('new') === 'on',
      origin_verified: f.get('origin') === 'on',
      weight_g: weight,
      size: sizeValue === '' ? null : sizeValue,
      images: editing?.images || ['/products/necklace-22.jpg'],
      is_active: true,
    };
    const req = editing
      ? supabase!.from('products').update(item).eq('id', editing.id).select('*,category:categories(*)').single()
      : supabase!.from('products').insert(item).select('*,category:categories(*)').single();
    const { data, error } = await req;
    if (error) {
      notify(error.message, 'error');
      return;
    }
    setProducts((p) => (editing ? p.map((x) => (x.id === editing.id ? (data as Product) : x)) : [data as Product, ...p]));
    setEditing(null);
    notify('تم حفظ المنتج.');
  };

  const deleteProduct = async (p: Product) => {
    if (!confirm(`حذف ${p.name}؟`)) return;
    const { error } = await supabase!.from('products').delete().eq('id', p.id);
    if (error) {
      notify(error.message, 'error');
      return;
    }
    setProducts((v) => v.filter((x) => x.id !== p.id));
    notify('تم حذف المنتج.');
  };

  const saveSettings = async (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    const f = new FormData(e.currentTarget);
    let banners: unknown[] = [];
    try {
      banners = JSON.parse(String(f.get('homepage_banners') || '[]'));
    } catch {
      notify('صيغة بيانات البانرات يجب أن تكون JSON صحيحة.', 'error');
      return;
    }
    const deliveryFees: Record<string, number> = {};
    for (let index = 0; index < governorates.length; index += 1) {
      const raw = String(f.get(`fee_${index}`) ?? '').trim();
      const value = Number(raw);
      if (
        raw === '' ||
        !Number.isFinite(value) ||
        !Number.isInteger(value) ||
        value < 0 ||
        value > 1000000
      ) {
        notify('أدخلي أجور توصيل صحيحة لكل محافظة.', 'error');
        return;
      }
      deliveryFees[governorates[index]] = value;
    }
    const next = {
      store_name: String(f.get('store_name')),
      phone: String(f.get('phone')),
      instagram_url: String(f.get('instagram_url')),
      facebook_url: String(f.get('facebook_url')),
      delivery_fees: deliveryFees,
      announcement: String(f.get('announcement')),
      logo_url: String(f.get('logo_url')),
      homepage_banners: banners,
      updated_at: new Date().toISOString(),
    };
    const { error } = await supabase!.from('store_settings').upsert({ id: 1, ...next });
    if (error) {
      notify(error.message, 'error');
      return;
    }
    const savedSettings = { ...settings, ...next } as StoreSettings;
    setSettings(savedSettings);
    onSettingsSaved(savedSettings);
    notify('تم حفظ إعدادات المتجر.');
  };

  const totalRevenue = orders
    .filter((o) => o.status === 'delivered')
    .reduce((n, o) => n + Number(o.total_iqd), 0);
  const pending = orders.filter((o) => ['new', 'confirmed'].includes(o.status)).length;
  const completed = orders.filter((o) => o.status === 'delivered').length;
  const bestSelling = orders
    .flatMap((o) => o.order_items || [])
    .reduce((acc: any[], it: any) => {
      const name = it.product_name || it.products?.name || 'منتج';
      const found = acc.find((x) => x.name === name);
      if (found) found.qty += Number(it.quantity);
      else acc.push({ name, qty: Number(it.quantity) });
      return acc;
    }, [])
    .sort((a: any, b: any) => b.qty - a.qty)
    .slice(0, 5);
  const lowStockProducts = products.filter(
    (p) => p.stock_quantity > 0 && p.stock_quantity <= 2,
  );
  const shownProducts = lowStockOnly ? lowStockProducts : products;

  if (checking) return <div className="admin-loading" role="status">جارٍ التحقق من الجلسة...</div>;

  if (!user || !adminRole)
    return (
      <div className="admin-login-shell">
        <div className="admin-login">
          <button className="back-store" onClick={onBack}><ArrowRight size={17} /> العودة إلى المتجر</button>
          <a className="brand admin-logo" href="#" aria-label="AT SILVER" onClick={(e) => e.preventDefault()}>
            <img className="brand-logo" src="/at-silver-logo.png" alt="AT SILVER" width={1241} height={800} />
          </a>
          <h1>تسجيل الدخول</h1>
          <p>لوحة الإدارة تحتاج حساباً موثقاً بدور مدير.</p>
          <form onSubmit={signIn}>
            <label>
              البريد الإلكتروني
              <input
                type="email"
                required
                autoComplete="username"
                value={login.email}
                onChange={(e) => setLogin({ ...login, email: e.target.value })}
              />
            </label>
            <label>
              كلمة المرور
              <input
                type="password"
                required
                autoComplete="current-password"
                value={login.password}
                onChange={(e) => setLogin({ ...login, password: e.target.value })}
              />
            </label>
            {loginError && <div className="form-error" role="alert">{loginError}</div>}
            <button className="button dark full" disabled={loading}>
              {loading ? 'جارٍ التحقق...' : 'دخول'} <ShieldCheck size={17} />
            </button>
          </form>
          <p className="admin-login-note">لا توجد بيانات دخول افتراضية. أعدي حساب المدير وفق SETUP.md.</p>
        </div>
      </div>
    );

  const tabTitle =
    tab === 'overview' ? 'نظرة عامة' : tab === 'products' ? 'المنتجات' : tab === 'orders' ? 'الطلبات' : 'الإعدادات';
  const uploadedImages = editing?.images?.filter((x) => !x.startsWith('/at-silver-hero')) || [];

  return (
    <div className="admin-shell">
      <aside className="admin-sidebar" data-lenis-prevent>
        <div className="admin-brand">
          <span className="admin-brand-name">AT SILVER</span>
          <span className="admin-brand-sub">إدارة المتجر</span>
        </div>
        <nav className="admin-nav" aria-label="أقسام لوحة الإدارة">
          <button
            className={tab === 'overview' ? 'is-active' : ''}
            aria-current={tab === 'overview' ? 'page' : undefined}
            aria-label="نظرة عامة"
            onClick={() => setTab('overview')}
          >
            <LayoutDashboard size={18} /><span>نظرة عامة</span>
          </button>
          <button
            className={tab === 'products' ? 'is-active' : ''}
            aria-current={tab === 'products' ? 'page' : undefined}
            aria-label="المنتجات"
            onClick={() => setTab('products')}
          >
            <Package size={18} /><span>المنتجات</span>
          </button>
          <button
            className={tab === 'orders' ? 'is-active' : ''}
            aria-current={tab === 'orders' ? 'page' : undefined}
            aria-label="الطلبات"
            onClick={() => setTab('orders')}
          >
            <ShoppingBag size={18} /><span>الطلبات</span>{pending > 0 && <b>{formatCount(pending)}</b>}
          </button>
          <button
            className={tab === 'settings' ? 'is-active' : ''}
            aria-current={tab === 'settings' ? 'page' : undefined}
            aria-label="الإعدادات"
            onClick={() => setTab('settings')}
          >
            <SlidersHorizontal size={18} /><span>الإعدادات</span>
          </button>
        </nav>
        <div className="admin-sidebar-foot">
          <button
            aria-label="تسجيل الخروج"
            onClick={async () => {
              await supabase?.auth.signOut();
              setUser(null);
              setAdminRole(false);
            }}
          >
            <LogOut size={17} /><span>تسجيل الخروج</span>
          </button>
          <button aria-label="العودة للمتجر" onClick={onBack}>
            <ArrowRight size={17} /><span>العودة للمتجر</span>
          </button>
        </div>
      </aside>

      <main className="admin-main">
        <div className="admin-top">
          <span className="admin-breadcrumb">لوحة التحكم / {tabTitle}</span>
          <span className="admin-account"><ShieldCheck size={16} /> مدير موثق</span>
        </div>

        {tab === 'overview' && (
          <>
            <div className="admin-page-head">
              <div>
                <h1>نظرة عامة</h1>
                <p>ملخص الطلبات والمنتجات من قاعدة البيانات.</p>
              </div>
            </div>
            <div className="stats-grid">
              <div><span>إجمالي الطلبات</span><b>{formatCount(orders.length)}</b><ShoppingBag size={18} /></div>
              <div><span>طلبات قيد المتابعة</span><b>{formatCount(pending)}</b><Package size={18} /></div>
              <div><span>إيرادات الطلبات المكتملة</span><b>{formatIQD(totalRevenue)}</b><CheckCircle2 size={18} /></div>
              <div><span>طلبات مكتملة</span><b>{formatCount(completed)}</b><CheckCircle2 size={18} /></div>
              <div><span>المنتجات النشطة</span><b>{formatCount(products.length)}</b><Heart size={18} /></div>
            </div>
            <section className="admin-panel">
              <div className="admin-panel-head">
                <div><h2>أحدث الطلبات</h2><p>آخر الطلبات المسجلة.</p></div>
                <button onClick={() => setTab('orders')}>كل الطلبات <ArrowLeft size={16} /></button>
              </div>
              <OrderTable orders={orders.slice(0, 5)} onStatus={updateStatus} />
            </section>
            <div className="admin-cols">
              <section className="admin-panel">
                <div className="admin-panel-head">
                  <div><h2>الأكثر طلباً</h2><p>حسب الكميات في الطلبات المسجلة.</p></div>
                </div>
                {bestSelling.length ? (
                  <div className="inventory-list">
                    {bestSelling.map((p: any) => (
                      <div key={p.name}><span>{p.name}</span><b>{pieceCount(Number(p.qty))}</b></div>
                    ))}
                  </div>
                ) : (
                  <p className="admin-empty">تظهر هنا القطع الأكثر طلباً بعد تسجيل الطلبات.</p>
                )}
              </section>
              <section className="admin-panel">
                <div className="admin-panel-head">
                  <div><h2>المخزون</h2><p>الكمية المتوفرة لكل قطعة.</p></div>
                  <button onClick={() => setTab('products')}>إدارة المنتجات <ArrowLeft size={16} /></button>
                </div>
                <div className="inventory-list">
                  {products.slice(0, 6).map((p) => (
                    <div key={p.id}>
                      <span>{p.name}</span>
                      <b className={p.stock_quantity < 3 ? 'low-stock' : ''}>{formatCount(p.stock_quantity)}</b>
                      <span>{formatIQD(p.price_iqd)}</span>
                    </div>
                  ))}
                </div>
              </section>
            </div>
          </>
        )}

        {tab === 'products' && (
          <>
            <div className="admin-page-head">
              <div>
                <h1>المنتجات</h1>
                <p>تعديل بيانات المنتجات والمخزون.</p>
              </div>
              <div className="admin-page-actions">
                <button
                  type="button"
                  className={`button outline admin-low-stock-toggle ${lowStockOnly ? 'is-active' : ''}`}
                  aria-pressed={lowStockOnly}
                  onClick={() => setLowStockOnly((value) => !value)}
                >
                  {lowStockOnly ? 'عرض كل المنتجات' : 'المخزون المنخفض'}
                </button>
                <button
                  className="button dark"
                  onClick={() =>
                    setEditing({
                      id: '',
                      name: '',
                      slug: '',
                      description: '',
                      price_iqd: 0,
                      category_id: 'rings',
                      images: ['/products/necklace-22.jpg'],
                      stock_quantity: 0,
                      sku: '',
                      origin_verified: false,
                      is_featured: false,
                      is_new: false,
                      weight_g: null,
                      size: null,
                    })
                  }
                >
                  <Plus size={17} /> إضافة منتج
                </button>
              </div>
            </div>
            <div className="admin-panel">
              {shownProducts.length ? (
                <div className="admin-product-list">
                  {shownProducts.map((p) => (
                    <div key={p.id} className="admin-product-row">
                      <img src={imageUrl(p)} alt="" width={900} height={1200} />
                      <div>
                        <b>{p.name}</b>
                        <span>{p.sku}، {formatIQD(p.price_iqd)}</span>
                        {p.stock_quantity > 0 && p.stock_quantity <= 2 && (
                          <span className="low-stock-badge">مخزون منخفض</span>
                        )}
                      </div>
                      <span className={p.stock_quantity < 3 ? 'low-stock' : ''}>{formatCount(p.stock_quantity)} في المخزون</span>
                      <button aria-label={`تعديل ${p.name}`} onClick={() => setEditing(p)}>تعديل</button>
                      <button className="delete-btn" aria-label={`حذف ${p.name}`} onClick={() => deleteProduct(p)}>
                        <Trash2 size={17} />
                      </button>
                    </div>
                  ))}
                </div>
              ) : lowStockOnly ? (
                <p className="admin-empty">لا توجد قطع بمخزون منخفض حالياً.</p>
              ) : null}
            </div>
          </>
        )}

        {tab === 'orders' && (
          <>
            <div className="admin-page-head">
              <div>
                <h1>الطلبات</h1>
                <p>طلبات العملاء وحالة التوصيل.</p>
              </div>
            </div>
            <div className="admin-panel">
              <OrderTable orders={orders} onStatus={updateStatus} />
            </div>
          </>
        )}

        {tab === 'settings' && (
          <>
            <div className="admin-page-head">
              <div>
                <h1>الإعدادات</h1>
                <p>بيانات التواصل ورسوم التوصيل والبانرات.</p>
              </div>
            </div>
            <form className="admin-panel settings-form" onSubmit={saveSettings}>
              <div className="form-row">
                <label>اسم المتجر<input name="store_name" defaultValue={settings.store_name} /></label>
                <label>هاتف المتجر<input name="phone" defaultValue={settings.phone} /></label>
              </div>
              <div className="form-row">
                <label>رابط إنستغرام<input name="instagram_url" defaultValue={settings.instagram_url} /></label>
                <label>رابط فيسبوك<input name="facebook_url" defaultValue={settings.facebook_url} /></label>
              </div>
              <label>رابط الشعار<input name="logo_url" defaultValue={settings.logo_url || ''} /></label>
              <fieldset className="fee-grid">
                <legend>أجور التوصيل لكل محافظة (د.ع)</legend>
                {governorates.map((g, index) => (
                  <label key={g}>
                    {g}
                    <input
                      name={`fee_${index}`}
                      type="number"
                      min="0"
                      max="1000000"
                      step="1"
                      inputMode="numeric"
                      required
                      defaultValue={settings.delivery_fees?.[g] ?? settings.delivery_fees?.default ?? 0}
                    />
                  </label>
                ))}
              </fieldset>
              <label>
                إعلان المتجر
                <input name="announcement" defaultValue={settings.announcement || ''} placeholder="رسالة تظهر أعلى الموقع" />
              </label>
              <label>
                بيانات البانرات الرئيسية (JSON)
                <textarea
                  name="homepage_banners"
                  defaultValue={JSON.stringify(settings.homepage_banners || [], null, 2)}
                  rows={5}
                />
              </label>
              <button className="button dark">حفظ الإعدادات <Check size={17} /></button>
            </form>
          </>
        )}

        {editing && (
          <div className="modal-scrim" onMouseDown={() => setEditing(null)} role="presentation">
            <div
              className="admin-product-modal"
              role="dialog"
              aria-modal="true"
              aria-labelledby="edit-product-title"
              data-lenis-prevent
              onMouseDown={(e) => e.stopPropagation()}
            >
              <button className="modal-close icon-btn" aria-label="إغلاق" onClick={() => setEditing(null)}><X size={20} /></button>
              <h2 id="edit-product-title">{editing.id ? 'تعديل المنتج' : 'إضافة منتج'}</h2>
              <form onSubmit={saveProduct}>
                <label>اسم المنتج<input name="name" required defaultValue={editing.name} /></label>
                <label>الرابط التعريفي<input name="slug" defaultValue={editing.slug} /></label>
                <label>الوصف<textarea name="description" rows={3} defaultValue={editing.description} /></label>
                <div className="form-row">
                  <label>السعر (د.ع)<input name="price" type="number" min="0" required defaultValue={editing.price_iqd} /></label>
                  <label>المخزون<input name="stock" type="number" min="0" required defaultValue={editing.stock_quantity} /></label>
                </div>
                <div className="form-row">
                  <label>
                    التصنيف
                    <select name="category" defaultValue={editing.category_id}>
                      {categories.map((c) => <option value={c.id} key={c.id}>{c.name}</option>)}
                    </select>
                  </label>
                  <label>رمز المنتج<input name="sku" required defaultValue={editing.sku} /></label>
                </div>
                <div className="form-row">
                  <label>
                    الوزن (غرام)
                    <input
                      name="weight"
                      type="number"
                      min="0.01"
                      step="0.01"
                      inputMode="decimal"
                      defaultValue={editing.weight_g ?? ''}
                    />
                  </label>
                  <label>
                    المقاس
                    <input
                      name="size"
                      maxLength={80}
                      defaultValue={editing.size ?? ''}
                      placeholder="مثال: ٥٠ أو ١٨ سم"
                    />
                  </label>
                </div>
                <label className="upload-images">
                  صور المنتج
                  <input
                    type="file"
                    accept="image/jpeg,image/png,image/webp"
                    multiple
                    onChange={async (e) => {
                      const files = Array.from(e.target.files || []);
                      if (!files.length) return;
                      if (!supabase) {
                        notify('ارفعي الصور بعد إعداد Supabase.', 'error');
                        return;
                      }
                      try {
                        const urls: string[] = [];
                        for (const file of files) {
                          if (file.size > 8 * 1024 * 1024) throw new Error('الحد الأقصى لحجم الصورة 8 ميغابايت.');
                          const path = `${crypto.randomUUID()}-${file.name.replace(/[^a-zA-Z0-9._-]/g, '-')}`;
                          const { error } = await supabase.storage
                            .from('product-images')
                            .upload(path, file, { upsert: false, contentType: file.type });
                          if (error) throw error;
                          urls.push(supabase.storage.from('product-images').getPublicUrl(path).data.publicUrl);
                        }
                        setEditing((old) =>
                          old
                            ? { ...old, images: [...urls, ...old.images.filter((x) => !x.startsWith('/at-silver-hero'))] }
                            : old,
                        );
                        notify('تم رفع صور المنتج.');
                      } catch (err) {
                        notify(err instanceof Error ? err.message : 'تعذر رفع الصور.', 'error');
                      }
                    }}
                  />
                  <span>
                    {uploadedImages.length
                      ? `تم اختيار ${pieceCount(uploadedImages.length)}`
                      : 'تُقبل JPG و PNG و WebP حتى 8 ميغابايت للصورة.'}
                  </span>
                  {uploadedImages.length > 0 && (
                    <span className="upload-previews">
                      {uploadedImages.map((img) => (
                        <img key={img} src={img} alt="" width={900} height={1200} />
                      ))}
                    </span>
                  )}
                </label>
                <div className="admin-checks">
                  <label><input name="featured" type="checkbox" defaultChecked={editing.is_featured} /> مميز</label>
                  <label><input name="new" type="checkbox" defaultChecked={editing.is_new} /> جديد</label>
                  <label><input name="origin" type="checkbox" defaultChecked={editing.origin_verified} /> المنشأ الإيطالي موثق</label>
                </div>
                <button className="button dark full">حفظ المنتج <Check size={17} /></button>
                <small>رفع الصور يُدار عبر Supabase Storage. تُستخدم صورة العرض حتى إعداد التخزين.</small>
              </form>
            </div>
          </div>
        )}
      </main>
    </div>
  );
}

function OrderTable({ orders, onStatus }: { orders: any[]; onStatus: (id: string, status: string) => void }) {
  const labels = ORDER_STATUS;
  const [detail, setDetail] = useState<any>(null);
  const [query, setQuery] = useState('');
  const [statusFilter, setStatusFilter] = useState('all');
  const visible = orders.filter(
    (o) =>
      (statusFilter === 'all' || o.status === statusFilter) &&
      (!query || `${o.order_number} ${o.customer_name} ${o.phone}`.toLowerCase().includes(query.toLowerCase())),
  );

  return (
    <div className="orders-wrap">
      <div className="order-filters">
        <input
          aria-label="البحث في الطلبات"
          placeholder="رقم الطلب أو اسم العميل أو الهاتف"
          value={query}
          onChange={(e) => setQuery(e.target.value)}
        />
        <select aria-label="تصفية حسب الحالة" value={statusFilter} onChange={(e) => setStatusFilter(e.target.value)}>
          <option value="all">كل الحالات</option>
          {Object.entries(labels).map(([value, label]) => <option key={value} value={value}>{label}</option>)}
        </select>
      </div>
      <div className="table-scroll">
        <table className="orders-table">
          <thead>
            <tr>
              <th>رقم الطلب</th>
              <th>العميل</th>
              <th>التاريخ</th>
              <th>الإجمالي</th>
              <th>الحالة</th>
              <th>التفاصيل</th>
            </tr>
          </thead>
          <tbody>
            {visible.map((o) => (
              <tr key={o.id}>
                <td><b dir="ltr">{o.order_number}</b></td>
                <td>{o.customer_name}<small dir="ltr">{o.phone}</small></td>
                <td>{new Date(o.created_at).toLocaleDateString('ar-IQ')}</td>
                <td>{formatIQD(Number(o.total_iqd))}</td>
                <td>
                  <select
                    aria-label={`حالة الطلب ${o.order_number}`}
                    value={o.status}
                    onChange={(e) => onStatus(o.id, e.target.value)}
                  >
                    {Object.entries(labels).map(([value, label]) => <option key={value} value={value}>{label}</option>)}
                  </select>
                </td>
                <td><button className="order-view" onClick={() => setDetail(o)}>عرض</button></td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      {!visible.length && (
        <p className="admin-empty">{orders.length ? 'لا توجد طلبات تطابق البحث.' : 'لا توجد طلبات مسجلة حتى الآن.'}</p>
      )}
      {detail && (
        <div className="modal-scrim" onMouseDown={() => setDetail(null)} role="presentation">
          <div
            className="admin-product-modal order-detail"
            role="dialog"
            aria-modal="true"
            aria-labelledby="order-detail-title"
            data-lenis-prevent
            onMouseDown={(e) => e.stopPropagation()}
          >
            <button className="modal-close icon-btn" aria-label="إغلاق" onClick={() => setDetail(null)}><X size={20} /></button>
            <h2 id="order-detail-title">الطلب <span dir="ltr">{detail.order_number}</span></h2>
            <div className="order-detail-grid">
              <div><span>العميل</span><b>{detail.customer_name}</b></div>
              <div><span>الهاتف</span><b dir="ltr">{detail.phone}</b></div>
              <div className="wide"><span>العنوان</span><b>{detail.governorate}، {detail.city}، {detail.address}</b></div>
              <div><span>تغليف الهدية</span><b>{detail.gift_wrap ? 'نعم' : 'لا'}</b></div>
              {detail.gift_wrap && detail.gift_message ? (
                <div className="wide"><span>رسالة البطاقة</span><b>{detail.gift_message}</b></div>
              ) : null}
              <div className="wide"><span>ملاحظات</span><b>{detail.notes || 'لا توجد'}</b></div>
            </div>
            <h3>القطع</h3>
            {(detail.order_items || []).map((item: any) => (
              <div className="detail-line" key={item.id}>
                <span>{item.product_name} × {formatCount(Number(item.quantity))}</span>
                <b>{formatIQD(Number(item.line_total_iqd))}</b>
              </div>
            ))}
            {Number(detail.discount_iqd) > 0 && (
              <div className="detail-line">
                <span>الخصم{detail.coupon_code ? ` (${detail.coupon_code})` : ''}</span>
                <b>-{formatIQD(Number(detail.discount_iqd))}</b>
              </div>
            )}
            {Number(detail.delivery_fee_iqd) > 0 && (
              <div className="detail-line">
                <span>رسوم التوصيل</span>
                <b>{formatIQD(Number(detail.delivery_fee_iqd))}</b>
              </div>
            )}
            <div className="detail-total">
              <span>الإجمالي، {labels[detail.status] || detail.status}</span>
              <b>{formatIQD(Number(detail.total_iqd))}</b>
            </div>
            <h3>سجل الحالة</h3>
            <div className="history-list">
              {(detail.order_status_history || [])
                .slice()
                .sort((a: any, b: any) => new Date(a.changed_at).getTime() - new Date(b.changed_at).getTime())
                .map((h: any) => (
                  <div key={h.id}>
                    <span>{labels[h.new_status] || h.new_status}</span>
                    <small>{new Date(h.changed_at).toLocaleString('ar-IQ')}</small>
                  </div>
                ))}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

function OrderTracking({
  initialNumber,
  initialPhone,
  onClose,
}: {
  initialNumber: string;
  initialPhone: string;
  onClose: () => void;
}) {
  const [orderNumber, setOrderNumber] = useState(initialNumber);
  const [phone, setPhone] = useState(initialPhone);
  const [phoneError, setPhoneError] = useState('');
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);
  const [result, setResult] = useState<TrackResult | null>(null);

  const submit = async (e: FormEvent) => {
    e.preventDefault();
    if (loading) return;
    const cleanNumber = orderNumber.trim();
    const cleanPhone = phone.replace(/[\s-]/g, '');
    setPhoneError('');
    setError('');
    setResult(null);
    if (!cleanNumber) {
      setError('أدخلي رقم الطلب.');
      return;
    }
    if (!/^07[0-9]{9}$/.test(cleanPhone)) {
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
        order_number: tracked.order_number,
        status: tracked.status,
        history: Array.isArray(tracked.history) ? tracked.history : [],
      });
    } catch (err) {
      setError(err instanceof Error ? err.message : 'تعذر تتبع الطلب. حاولي مرة أخرى.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="modal-scrim" onMouseDown={onClose} role="presentation">
      <div
        className="tracking-modal"
        role="dialog"
        aria-modal="true"
        aria-labelledby="tracking-title"
        data-lenis-prevent
        onMouseDown={(e) => e.stopPropagation()}
      >
        <button className="modal-close icon-btn" aria-label="إغلاق" onClick={onClose}><X size={20} /></button>
        <h2 id="tracking-title">تتبّع الطلب</h2>
        <p className="tracking-intro">
          أدخلي رقم الطلب ورقم الهاتف المسجل في الطلب لعرض حالته.
        </p>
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
              aria-describedby={phoneError ? 'tracking-phone-error' : undefined}
            />
            {phoneError && (
              <span className="field-error" id="tracking-phone-error" role="alert">{phoneError}</span>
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
                {ORDER_STATUS[result.status] || result.status}
              </b>
            </div>
            <h3>سجل الحالات</h3>
            {result.history.length ? (
              <div className="history-list">
                {result.history.map((entry, index) => (
                  <div key={`${entry.status}-${entry.changed_at}-${index}`}>
                    <span>{ORDER_STATUS[entry.status] || entry.status}</span>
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
    </div>
  );
}

function PoliciesView({ waLink }: { waLink: (text: string) => string }) {
  const [active, setActive] = useState(policyTabs[0].id);
  const current = policyTabs.find((tab) => tab.id === active) || policyTabs[0];
  return (
    <section className="policies-page" aria-labelledby="policies-title">
      <div className="policies-head">
        <h1 id="policies-title">السياسات</h1>
      </div>
      <div className="policy-tabs" role="tablist" aria-label="سياسات المتجر">
        {policyTabs.map((tab) => (
          <button
            key={tab.id}
            id={`policy-tab-${tab.id}`}
            type="button"
            role="tab"
            aria-selected={active === tab.id}
            aria-controls="policy-panel"
            className={active === tab.id ? 'is-active' : ''}
            onClick={() => setActive(tab.id)}
          >
            {tab.label}
          </button>
        ))}
      </div>
      <article
        className="policy-card"
        id="policy-panel"
        role="tabpanel"
        aria-labelledby={`policy-tab-${current.id}`}
        tabIndex={0}
      >
        <h2>{current.title}</h2>
        {current.blocks.map((block, index) => (
          <section className="policy-block" key={`${current.id}-${index}`}>
            {block.heading ? <h3>{block.heading}</h3> : null}
            {block.paragraphs.map((paragraph, paragraphIndex) => (
              <p key={paragraphIndex}>{paragraph}</p>
            ))}
          </section>
        ))}
      </article>
      <div className="policies-contact">
        <a
          className="button dark"
          href={waLink('مرحباً AT SILVER، لدي سؤال حول سياسات المتجر.')}
          target="_blank"
          rel="noreferrer"
        >
          <MessageCircle size={17} /> تواصلي معنا
        </a>
      </div>
    </section>
  );
}

function FavoritesView({
  products,
  favorites,
  loading,
  onFav,
  onOpen,
  onAdd,
  onShop,
  waLink,
}: {
  products: Product[];
  favorites: string[];
  loading: boolean;
  onFav: (id: string) => void;
  onOpen: (product: Product) => void;
  onAdd: (product: Product) => void;
  onShop: () => void;
  waLink: (text: string) => string;
}) {
  const saved = products.filter((p) => favorites.includes(p.id));
  const isLoading = loading && !products.length;
  const shareMessage =
    'مرحباً AT SILVER، هذه القطع المحفوظة في المفضلة:\n' +
    saved.map((p) => `• ${p.name} — ${formatIQD(p.price_iqd)}`).join('\n') +
    `\n\nرابط المتجر: ${window.location.origin}/`;
  return (
    <section className="favorites-page" aria-labelledby="favorites-title">
      <div className="favorites-head">
        <div>
          <h1 id="favorites-title">المفضلة</h1>
          <p className="favorites-count" aria-live="polite">
            {isLoading ? 'جارٍ تحميل القطع…' : pieceCount(saved.length)}
          </p>
        </div>
        {!isLoading && saved.length > 0 && (
          <a
            className="button outline favorites-share"
            href={waLink(shareMessage)}
            target="_blank"
            rel="noreferrer"
          >
            <MessageCircle size={17} /> مشاركة المفضلة
          </a>
        )}
      </div>
      {isLoading ? (
        <div className="empty-state">
          <p role="status">جارٍ تحميل القطع…</p>
        </div>
      ) : saved.length ? (
        <div className="product-grid">
          {saved.map((p) => (
            <ProductCard
              key={p.id}
              product={p}
              favorite
              onFav={() => onFav(p.id)}
              onOpen={() => onOpen(p)}
              onAdd={() => onAdd(p)}
            />
          ))}
        </div>
      ) : (
        <div className="favorites-empty">
          <Heart size={64} strokeWidth={1.2} aria-hidden="true" />
          <h2>لم تحفظي أي قطعة بعد</h2>
          <p>اضغطي على القلب في أي بطاقة منتج لحفظها هنا.</p>
          <button className="button dark" onClick={onShop}>
            تسوقي القطع <ArrowLeft size={16} />
          </button>
        </div>
      )}
    </section>
  );
}

function Hero({ onShop, onCategories }: { onShop: () => void; onCategories: () => void }) {
  const ref = useRef<HTMLElement>(null);
  useLayoutEffect(() => {
    const root = ref.current;
    if (!root) return;
    const mm = gsap.matchMedia();
    mm.add('(prefers-reduced-motion: no-preference)', () => {
      const ctx = gsap.context(() => {
        const tl = gsap.timeline({ defaults: { ease: 'power3.out' } });
        const image = root.querySelector('.hero-media img');
        const title = root.querySelector('h1');
        const lead = root.querySelector('.hero-lead');
        const actions = root.querySelector('.hero-actions');
        const stamp = root.querySelector('.hero-stamp');
        if (image) tl.from(image, { scale: 1.04, opacity: 0.75, duration: 1.5, ease: 'power2.out' }, 0);
        if (title) tl.from(title, { y: 28, opacity: 0, duration: 0.9 }, 0.1);
        if (lead) tl.from(lead, { y: 18, opacity: 0, duration: 0.8 }, 0.25);
        if (actions) tl.from(actions, { y: 14, opacity: 0, duration: 0.7 }, 0.4);
        if (stamp) tl.from(stamp, { opacity: 0, scale: 0.88, duration: 0.7 }, 0.55);
      }, root);
      return () => ctx.revert();
    });
    return () => mm.revert();
  }, []);

  return (
    <section className="hero" id="home" ref={ref}>
      <div className="hero-media" aria-hidden="true">
        <picture>
          <source media="(max-width: 860px)" srcSet="/products/necklace-24.jpg" />
          <img src="/products/necklace-23.jpg" alt="" width={1086} height={1448} />
        </picture>
      </div>
      <div className="hero-inner">
        <div className="hero-copy">
          <h1>فضة إيطالية <span>عيار 925</span></h1>
          <p className="hero-lead">
            قلادات وخواتم وأساور وأطقم فضية. توصيل إلى جميع محافظات العراق والدفع عند الاستلام.
          </p>
          <div className="hero-actions">
            <button className="button sand" onClick={onShop}>
              تسوقي القطع <ArrowLeft size={17} />
            </button>
            <button className="button ghost-light" onClick={onCategories}>
              التصنيفات
            </button>
          </div>
        </div>
      </div>
      <div className="hero-stamp" aria-hidden="true">
        <span>925</span>
        <small>فضة<br />إسترلينية</small>
      </div>
    </section>
  );
}

function Reveal({ children, className }: { children: ReactNode; className?: string }) {
  const ref = useRef<HTMLDivElement>(null);
  useLayoutEffect(() => {
    const el = ref.current;
    if (!el) return;
    const mm = gsap.matchMedia();
    mm.add('(prefers-reduced-motion: no-preference)', () => {
      gsap.set(el, { y: 22, opacity: 0 });
      const trigger = ScrollTrigger.create({
        trigger: el,
        start: 'top 88%',
        once: true,
        onEnter: () => {
          gsap.to(el, { y: 0, opacity: 1, duration: 0.75, ease: 'power3.out', overwrite: true, clearProps: 'transform' });
        },
      });
      return () => trigger.kill();
    });
    return () => mm.revert();
  }, []);
  return <div ref={ref} className={className}>{children}</div>;
}

export default App;
