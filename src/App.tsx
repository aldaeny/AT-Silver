import {
  lazy,
  Suspense,
  Fragment,
  useEffect,
  useMemo,
  useRef,
  useState,
  type Dispatch,
  type FormEvent,
  type MouseEvent,
  type SetStateAction,
} from 'react';
import {
  Menu, Search, ShoppingBag, Heart, ArrowLeft, Plus, Minus, X, SlidersHorizontal,
  Instagram, Facebook, Phone, MapPin, Check, ChevronDown, ArrowRight, Share2,
  ShieldCheck, Truck, Banknote, LogOut, Package, LayoutDashboard, Trash2,
  MessageCircle, CheckCircle2, AlertCircle, Printer, Ticket, RotateCcw, Ruler,
} from 'lucide-react';
import { createPortal, flushSync } from 'react-dom';
import { categories, demoProducts, formatCount, formatIQD, governorates, isStoryImage, pieceCount, PRICE_ON_REQUEST, pricesHiddenNow, setPricesHidden, setStoreCategories, type Category, type Product } from './data';
import { faqItems } from './faqs';
import { policyTabs } from './policies';
import { silverCareTips } from './silverCare';
import { gsap, scrollToSection, scrollToTop, startSmoothScroll, willPlayIntro, withViewTransition, initScrollFx, prefersReducedMotion } from './lib/motion';
import IntroOverlay from './components/IntroOverlay';
import { supabase } from './lib/supabase';
import Categories from './components/Categories';
import Footer from './components/Footer';
import Hero from './components/Hero';
import InstagramFeed from './components/InstagramFeed';
import ProductCard from './components/ProductCard';
import Reveal from './components/Reveal';
import ScrollProgress from './components/ScrollProgress';
import { SearchBox } from './components/SearchBox';
import { formatStars, formatAvg, type RatingStat } from './components/ProductCard';
import ThemeToggle from './components/ThemeToggle';
import TrustStrip from './components/TrustStrip';
import { useFocusTrap } from './hooks/useFocusTrap';

const CompareView = lazy(() => import('./components/CompareView'));
const Checkout = lazy(() => import('./components/Checkout'));
const ProductModal = lazy(() => import('./components/ProductModal'));
const AccountView = lazy(() => import('./components/AccountView'));
const TrackView = lazy(() => import('./components/TrackView'));
const SizeGuideView = lazy(() => import('./components/SizeGuideView'));
const OffersView = lazy(() => import('./components/OffersView'));
const ReviewsView = lazy(() => import('./components/ReviewsView'));
const BestSellersView = lazy(() => import('./components/BestSellersView'));
import type { SiteReview } from './components/ReviewsView';
import type { CartLine, Coupon, Toast, StoreSettings, TrackResult, OrderItemRef } from './types';
import { ORDER_STATUS } from './types';
import {
  canTransitionOrderStatus,
  deliveryFeeFor,
  enabledGovernorates,
  isIraqiPhone,
  isValidSlug,
  nextOrderStatuses,
  normalizeIraqiPhone,
  normalizeWhatsAppPhone,
  summarizeOrders,
} from './lib/commerce.js';
import {
  applyTheme,
  initTheme,
  persistTheme,
  runThemeViewTransition,
  supportsThemeViewTransition,
  THEME_REVEAL_MS,
  THEME_TRANSITION_MS,
  watchSystemTheme,
  type Theme,
} from './lib/theme.js';

const WA = '9647804221305';
const RETURN_REQUEST_STATUS: Record<string, string> = {
  pending: 'قيد المراجعة',
  approved: 'مقبول',
  rejected: 'مرفوض',
};
const toDateTimeLocal = (value?: string | null) => {
  if (!value) return '';
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return '';
  const offset = date.getTimezoneOffset() * 60000;
  return new Date(date.getTime() - offset).toISOString().slice(0, 16);
};
const imageUrl = (p: Product) => p.images?.[0] || '/products/necklace-22.jpg';

function RouteFallback() {
  return (
    <div className="route-loading" role="status" aria-live="polite">
      جارٍ التحميل...
    </div>
  );
}

type HomeReview = {
  id: string;
  product_id: string;
  rating: number;
  comment: string;
  created_at: string;
};

type SavedCart = {
  userId: string;
  name: string;
  phone: string;
  items: { name: string; qty: number }[];
  total: number;
  updatedAt: string;
};

type FavPriceDrop = {
  id: string;
  name: string;
  newPrice: number;
  percent: number;
};

function App() {
  const [theme, setTheme] = useState<Theme>(() => initTheme());
  const themeTransitionTimer = useRef<number | null>(null);
  const cartDrawerRef = useRef<HTMLElement>(null);
  const orderSuccessRef = useRef<HTMLDivElement>(null);
  const [products, setProducts] = useState<Product[]>(supabase ? [] : demoProducts);
  const [dataError, setDataError] = useState('');
  const [storeSettings, setStoreSettings] = useState<StoreSettings | null>(null);
  const [, setCategoriesTick] = useState(0);
  setPricesHidden(storeSettings?.show_prices !== true);
  const [cart, setCart] = useState<CartLine[]>(() => JSON.parse(localStorage.getItem('ats-cart') || '[]'));
  const [cartAccountId, setCartAccountId] = useState<string | null>(null);
  const [cartSyncedUser, setCartSyncedUser] = useState<string | null>(null);
  const cartMergingRef = useRef(false);
  const cartRef = useRef(cart);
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
  const [comparePage, setComparePage] = useState(location.pathname === '/compare');
  const [faqPage, setFaqPage] = useState(location.pathname === '/faq');
  const [accountPage, setAccountPage] = useState(location.pathname === '/account');
  const [trackPage, setTrackPage] = useState(location.pathname === '/track');
  const [sizeGuidePage, setSizeGuidePage] = useState(location.pathname === '/size-guide');
  const [offersPage, setOffersPage] = useState(location.pathname === '/offers');
  const [reviewsPage, setReviewsPage] = useState(location.pathname === '/reviews');
  const [bestSellersPage, setBestSellersPage] = useState(location.pathname === '/best-sellers');
  const [carePage, setCarePage] = useState(location.pathname === '/care');
  const [compareIds, setCompareIds] = useState<string[]>(() => {
    try {
      const stored = JSON.parse(localStorage.getItem('ats-compare') || '[]');
      return Array.isArray(stored)
        ? stored.filter((value): value is string => typeof value === 'string').slice(0, 3)
        : [];
    } catch {
      return [];
    }
  });
  const [recentlyViewed, setRecentlyViewed] = useState<string[]>(() => {
    try {
      const stored = JSON.parse(localStorage.getItem('ats-recently-viewed') || '[]');
      return Array.isArray(stored)
        ? stored.filter((value): value is string => typeof value === 'string').slice(0, 6)
        : [];
    } catch {
      return [];
    }
  });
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
  const [minPrice, setMinPrice] = useState<number | null>(null);
  const [maxPrice, setMaxPrice] = useState<number | null>(null);
  const [onlyFavs, setOnlyFavs] = useState(false);
  const [sizeFilter, setSizeFilter] = useState('all');
  const [weightFilter, setWeightFilter] = useState('all');
  const [loading, setLoading] = useState(Boolean(supabase));
  const [bestSellerIds, setBestSellerIds] = useState<string[]>([]);
  const [reviews, setReviews] = useState<{ product_id: string; rating: number }[]>([]);
  const [homeReviews, setHomeReviews] = useState<HomeReview[]>([]);
  const [siteReviews, setSiteReviews] = useState<SiteReview[]>([]);
  const [siteReviewsLoaded, setSiteReviewsLoaded] = useState(!supabase);
  const [favAlertHidden, setFavAlertHidden] = useState('');
  const [favPriceDrops, setFavPriceDrops] = useState<FavPriceDrop[]>([]);
  const [collapsedGroups, setCollapsedGroups] = useState<string[]>(() => {
    try {
      const parsed = JSON.parse(localStorage.getItem('ats-collapsed-groups') || '[]') as unknown;
      return Array.isArray(parsed) ? parsed.filter((v): v is string => typeof v === 'string') : [];
    } catch {
      return [];
    }
  });
  const [introPlaying, setIntroPlaying] = useState(() => willPlayIntro());
  const [cartClosing, setCartClosing] = useState(false);
  const [removingLineId, setRemovingLineId] = useState<string | null>(null);

  const closeCart = () => {
    if (cartClosing) return;
    setCartClosing(true);
    window.setTimeout(() => {
      setCartOpen(false);
      setCartClosing(false);
    }, 240);
  };

  const closeOrderSuccess = () => {
    setOrderConfirmation('');
    setWhatsAppConfirmation('');
    setOrderDeliveryFee(null);
  };

  useFocusTrap(cartOpen && !cartClosing, cartDrawerRef, closeCart);
  useFocusTrap(Boolean(orderConfirmation) && !trackingOpen, orderSuccessRef, closeOrderSuccess);

  const removeLine = (id: string) => {
    setRemovingLineId(id);
    window.setTimeout(() => {
      setCart((lines) => lines.filter((l) => l.product.id !== id));
      setRemovingLineId(null);
    }, prefersReducedMotion() ? 0 : 230);
  };

  const toggleGroupCollapse = (id: string) => {
    setCollapsedGroups((list) => {
      const next = list.includes(id) ? list.filter((x) => x !== id) : [...list, id];
      try {
        localStorage.setItem('ats-collapsed-groups', JSON.stringify(next));
      } catch {
        /* التخزين غير متاح */
      }
      return next;
    });
  };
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
  const availableWeights = useMemo(
    () =>
      Array.from(
        new Set(
          products
            .map((p) => p.weight_g)
            .filter((value): value is number => typeof value === 'number' && Number.isFinite(value) && value > 0),
        ),
      ).sort((a, b) => a - b),
    [products],
  );
  const priceBounds = useMemo(() => {
    if (!products.length) return { min: 0, max: 1000 };
    const prices = products.map((p) => p.price_iqd);
    return { min: Math.min(...prices), max: Math.max(...prices) };
  }, [products]);
  const priceSpan = priceBounds.max - priceBounds.min;
  const minPriceValue = minPrice ?? priceBounds.min;
  const maxPriceValue = maxPrice ?? priceBounds.max;

  useEffect(() => {
    if (sizeFilter !== 'all' && !availableSizes.includes(sizeFilter)) setSizeFilter('all');
  }, [availableSizes, sizeFilter]);

  useEffect(() => {
    if (weightFilter !== 'all' && !availableWeights.some((weight) => String(weight) === weightFilter)) {
      setWeightFilter('all');
    }
  }, [availableWeights, weightFilter]);

  useEffect(() => {
    setMinPrice((value) =>
      value === null ? null : Math.max(priceBounds.min, Math.min(value, priceBounds.max)),
    );
    setMaxPrice((value) =>
      value === null ? null : Math.max(priceBounds.min, Math.min(value, priceBounds.max)),
    );
  }, [priceBounds]);

  useEffect(() => {
    cartRef.current = cart;
    localStorage.setItem('ats-cart', JSON.stringify(cart));
  }, [cart]);

  // مزامنة الحقيبة مع حساب العميلة، ودمج حقيبة الجهاز مع المحفوظة دون تكرار القطع.
  useEffect(() => {
    if (!supabase) return;
    let alive = true;
    supabase.auth.getSession().then(({ data }) => {
      if (alive) setCartAccountId(data.session?.user?.id || null);
    });
    const { data } = supabase.auth.onAuthStateChange((_event, session) => {
      setCartAccountId(session?.user?.id || null);
    });
    return () => {
      alive = false;
      data.subscription.unsubscribe();
    };
  }, []);

  useEffect(() => {
    if (!supabase) return;
    if (!cartAccountId) {
      setCartSyncedUser(null);
      return;
    }
    if (cartSyncedUser === cartAccountId || loading || dataError) return;
    let alive = true;
    cartMergingRef.current = true;
    const run = async () => {
      try {
        const { data, error } = await supabase!
          .from('customer_carts')
          .select('product_id, qty')
          .eq('user_id', cartAccountId);
        if (!alive || error) return;
        const dbRows = (data || []) as { product_id: string; qty: number | string }[];
        const byId = new Map<string, CartLine>();
        for (const line of cartRef.current) {
          const qty = Math.max(1, Math.floor(Number(line.qty) || 1));
          byId.set(line.product.id, { product: line.product, qty });
        }
        for (const row of dbRows) {
          const product = products.find((p) => p.id === row.product_id);
          if (!product) continue;
          const existing = byId.get(product.id);
          const dbQty = Math.max(1, Math.floor(Number(row.qty) || 1));
          const nextQty = existing ? Math.max(existing.qty, dbQty) : dbQty;
          const qty =
            product.stock_quantity > 0 ? Math.min(nextQty, product.stock_quantity) : nextQty;
          byId.set(product.id, { product: existing?.product || product, qty });
        }
        setCart(Array.from(byId.values()));
        setCartSyncedUser(cartAccountId);
      } catch {
        /* مزامنة صامتة: تبقى الحقيبة المحلية عند تعذر الاتصال */
      } finally {
        cartMergingRef.current = false;
      }
    };
    void run();
    return () => {
      alive = false;
      cartMergingRef.current = false;
    };
  }, [cartAccountId, cartSyncedUser, loading, products, dataError]);

  useEffect(() => {
    if (!supabase || !cartAccountId || cartSyncedUser !== cartAccountId) return;
    const userId = cartAccountId;
    const timer = window.setTimeout(async () => {
      if (cartMergingRef.current) return;
      const rows = cart
        .filter((line) => Boolean(line.product?.id))
        .map((line) => ({
          user_id: userId,
          product_id: line.product.id,
          qty: Math.max(1, Math.floor(Number(line.qty) || 1)),
          updated_at: new Date().toISOString(),
        }));
      try {
        if (rows.length) {
          const { error } = await supabase!
            .from('customer_carts')
            .upsert(rows, { onConflict: 'user_id,product_id' });
          if (error) return;
        }
        const ids = rows.map((row) => row.product_id);
        let del = supabase!.from('customer_carts').delete().eq('user_id', userId);
        if (ids.length) del = del.not('product_id', 'in', `(${ids.join(',')})`);
        await del;
      } catch {
        /* مزامنة صامتة: تبقى الحقيبة المحلية عند تعذر الاتصال */
      }
    }, 400);
    return () => window.clearTimeout(timer);
  }, [cart, cartAccountId, cartSyncedUser]);

  useEffect(() => {
    localStorage.setItem('ats-favs', JSON.stringify(favorites));
  }, [favorites]);

  useEffect(() => {
    if (!products.length || !storeSettings) return;
    let stored: Record<string, number> = {};
    try {
      const parsed = JSON.parse(localStorage.getItem('ats-fav-prices') || '{}') as unknown;
      if (parsed && typeof parsed === 'object' && !Array.isArray(parsed)) {
        for (const [id, value] of Object.entries(parsed as Record<string, unknown>)) {
          if (typeof value === 'number' && Number.isFinite(value) && value > 0) stored[id] = value;
        }
      }
    } catch {
      stored = {};
    }
    const next: Record<string, number> = { ...stored };
    const drops: FavPriceDrop[] = [];
    for (const product of products) {
      if (!favorites.includes(product.id)) continue;
      const current = Number(product.price_iqd);
      if (!Number.isFinite(current) || current <= 0) continue;
      const previous = stored[product.id];
      if (typeof previous === 'number' && current < previous) {
        const percent = Math.max(1, Math.round(((previous - current) / previous) * 100));
        drops.push({ id: product.id, name: product.name, newPrice: current, percent });
      }
      next[product.id] = current;
    }
    try {
      if (JSON.stringify(next) !== JSON.stringify(stored)) {
        localStorage.setItem('ats-fav-prices', JSON.stringify(next));
      }
    } catch {
      /* التخزين غير متاح */
    }
    if (drops.length && !pricesHiddenNow()) {
      setFavPriceDrops(drops);
    }
  }, [products, favorites, storeSettings]);

  useEffect(() => {
    localStorage.setItem('ats-compare', JSON.stringify(compareIds));
  }, [compareIds]);

  useEffect(() => {
    try {
      localStorage.setItem('ats-recently-viewed', JSON.stringify(recentlyViewed));
    } catch {
      /* التخزين غير متاح */
    }
  }, [recentlyViewed]);

  useEffect(() => {
    const id = selected?.id;
    if (!id) return;
    setRecentlyViewed((list) => {
      const next = [id, ...list.filter((value) => value !== id)].slice(0, 6);
      if (next.length === list.length && next.every((value, index) => value === list[index])) {
        return list;
      }
      return next;
    });
  }, [selected?.id]);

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
      .from('categories')
      .select('*')
      .eq('is_active', true)
      .order('sort_order', { ascending: true })
      .then(({ data }) => {
        if (data && data.length) {
          setStoreCategories(data as Category[]);
          setCategoriesTick((n) => n + 1);
        }
      });
    supabase
      .from('store_settings')
      .select('*')
      .eq('id', 1)
      .maybeSingle()
      .then(({ data }) => {
        if (data) setStoreSettings(data as StoreSettings);
      });
    supabase
      .rpc('best_selling_products', { p_limit: 24 })
      .then(({ data }) => {
        if (data) setBestSellerIds((data as { product_id: string }[]).map((row) => row.product_id));
      });
    supabase
      .from('product_reviews')
      .select('product_id, rating')
      .then(({ data }) => {
        if (data) setReviews(data as { product_id: string; rating: number }[]);
      });
    supabase
      .from('product_reviews')
      .select('id, product_id, rating, comment, created_at')
      .eq('is_visible', true)
      .order('created_at', { ascending: false })
      .limit(12)
      .then(({ data }) => {
        if (data) setHomeReviews(data as HomeReview[]);
      });
    supabase
      .from('product_reviews')
      .select('id, product_id, rating, comment, admin_reply, created_at')
      .eq('is_visible', true)
      .order('created_at', { ascending: false })
      .then(({ data }) => {
        if (data) setSiteReviews(data as SiteReview[]);
        setSiteReviewsLoaded(true);
      });
  }, []);

  useEffect(() => {
    if (!products.length) return;
    const slug = new URLSearchParams(window.location.search).get('product');
    if (!slug) return;
    const match = products.find((p) => p.slug === slug || p.id === slug);
    if (match) setSelected((current) => current ?? match);
  }, [products]);

  useEffect(() => startSmoothScroll(), []);

  useEffect(() => initScrollFx(), []);

  useEffect(() => {
    applyTheme(theme);
  }, [theme]);

  useEffect(
    () =>
      watchSystemTheme((next) => {
        setTheme(next);
      }),
    [],
  );

  useEffect(
    () => () => {
      if (themeTransitionTimer.current) window.clearTimeout(themeTransitionTimer.current);
      document.documentElement.classList.remove('theme-transition');
    },
    [],
  );

  const commitTheme = (next: Theme) => {
    applyTheme(next);
    persistTheme(next);
    setTheme(next);
  };

  const toggleTheme = (event?: MouseEvent<HTMLButtonElement>) => {
    const root = document.documentElement;
    if (root.dataset.themeVt === 'active') return;
    const next: Theme = theme === 'dark' ? 'light' : 'dark';
    const reduced = prefersReducedMotion();
    if (!reduced && supportsThemeViewTransition()) {
      const rect = event?.currentTarget?.getBoundingClientRect();
      const origin = rect ? { x: rect.left + rect.width / 2, y: rect.top + rect.height / 2 } : undefined;
      const started = runThemeViewTransition(
        () => {
          flushSync(() => commitTheme(next));
        },
        origin,
        THEME_REVEAL_MS,
      );
      if (started) return;
    }
    if (!reduced) {
      root.classList.add('theme-transition');
      if (themeTransitionTimer.current) window.clearTimeout(themeTransitionTimer.current);
      themeTransitionTimer.current = window.setTimeout(() => {
        root.classList.remove('theme-transition');
        themeTransitionTimer.current = null;
      }, THEME_TRANSITION_MS + 40);
    }
    commitTheme(next);
  };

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
      setComparePage(location.pathname === '/compare');
      setFaqPage(location.pathname === '/faq');
      setAccountPage(location.pathname === '/account');
      setTrackPage(location.pathname === '/track');
      setSizeGuidePage(location.pathname === '/size-guide');
      setOffersPage(location.pathname === '/offers');
      setReviewsPage(location.pathname === '/reviews');
      setBestSellersPage(location.pathname === '/best-sellers');
      setCarePage(location.pathname === '/care');
    };
    window.addEventListener('popstate', onPop);
    return () => window.removeEventListener('popstate', onPop);
  }, []);

  useEffect(() => {
    if (admin) scrollToTop();
  }, [admin]);

  useEffect(() => {
    if (admin || favPage || policiesPage || comparePage || faqPage || accountPage || trackPage || sizeGuidePage || offersPage || reviewsPage || bestSellersPage || carePage || !pendingSection) return;
    const id = pendingSection;
    setPendingSection('');
    scrollToSection(id);
  }, [admin, favPage, policiesPage, comparePage, faqPage, accountPage, trackPage, sizeGuidePage, offersPage, reviewsPage, bestSellersPage, carePage, pendingSection]);

  const overlayOpen =
    cartOpen || checkout || Boolean(selected) || Boolean(orderConfirmation) || trackingOpen;
  useEffect(() => {
    document.body.style.overflow = overlayOpen ? 'hidden' : '';
    return () => {
      document.body.style.overflow = '';
    };
  }, [overlayOpen]);

  const ratingStats = useMemo(() => {
    const sums = new Map<string, { sum: number; count: number }>();
    for (const r of reviews) {
      const cur = sums.get(r.product_id) || { sum: 0, count: 0 };
      cur.sum += Number(r.rating) || 0;
      cur.count += 1;
      sums.set(r.product_id, cur);
    }
    const stats = new Map<string, RatingStat>();
    sums.forEach((value, key) => {
      if (value.count > 0) stats.set(key, { avg: value.sum / value.count, count: value.count });
    });
    return stats;
  }, [reviews]);

  const filtered = useMemo(() => {
    const queryClean = query.trim().toLowerCase();
    const list = products.filter((p) => {
      const categoryName = p.category?.name || categories.find((c) => c.id === p.category_id)?.name || '';
      const matchesQuery =
        !queryClean ||
        `${p.name} ${p.description} ${p.sku || ''} ${categoryName}`.toLowerCase().includes(queryClean);
      return (
        (category === 'all' || p.category_id === category) &&
        matchesQuery &&
        (!onlyStock || p.stock_quantity > 0) &&
        (!onlyNew || p.is_new) &&
        (sizeFilter === 'all' || p.size?.trim() === sizeFilter) &&
        (weightFilter === 'all' || (p.weight_g != null && String(p.weight_g) === weightFilter)) &&
        (!onlyFavs || favorites.includes(p.id)) &&
        p.price_iqd >= minPriceValue &&
        p.price_iqd <= maxPriceValue
      );
    });
    if (sort === 'low') list.sort((a, b) => a.price_iqd - b.price_iqd);
    if (sort === 'high') list.sort((a, b) => b.price_iqd - a.price_iqd);
    if (sort === 'new') list.sort((a, b) => Number(b.is_new) - Number(a.is_new));
    if (sort === 'featured') list.sort((a, b) => Number(b.is_featured) - Number(a.is_featured));
    if (sort === 'rated') {
      list.sort((a, b) => {
        const ra = ratingStats.get(a.id);
        const rb = ratingStats.get(b.id);
        return (rb ? rb.avg : -1) - (ra ? ra.avg : -1) || (rb ? rb.count : 0) - (ra ? ra.count : 0);
      });
    }
    return list;
  }, [products, category, query, onlyStock, onlyNew, sizeFilter, weightFilter, onlyFavs, favorites, minPriceValue, maxPriceValue, sort, ratingStats]);

  const isDefaultView =
    category === 'all' &&
    !query.trim() &&
    !onlyStock &&
    !onlyNew &&
    !onlyFavs &&
    sizeFilter === 'all' &&
    weightFilter === 'all';

  const browseFiltersActive =
    !isDefaultView || minPrice !== null || maxPrice !== null;

  const groupedByType = useMemo(() => {
    if (!isDefaultView) return [];
    const sortList = (list: Product[]) => {
      const sorted = [...list];
      if (sort === 'low') sorted.sort((a, b) => a.price_iqd - b.price_iqd);
      if (sort === 'high') sorted.sort((a, b) => b.price_iqd - a.price_iqd);
      if (sort === 'new') sorted.sort((a, b) => Number(b.is_new) - Number(a.is_new));
      if (sort === 'featured') sorted.sort((a, b) => Number(b.is_featured) - Number(a.is_featured));
      if (sort === 'rated') {
        sorted.sort((a, b) => {
          const ra = ratingStats.get(a.id);
          const rb = ratingStats.get(b.id);
          return (rb ? rb.avg : -1) - (ra ? ra.avg : -1) || (rb ? rb.count : 0) - (ra ? ra.count : 0);
        });
      }
      return sorted;
    };
    return categories
      .map((c) => ({
        category: c,
        list: sortList(
          products.filter(
            (p) => p.category_id === c.id && p.price_iqd >= minPriceValue && p.price_iqd <= maxPriceValue,
          ),
        ),
      }))
      .filter((group) => group.list.length > 0);
  }, [isDefaultView, products, sort, minPriceValue, maxPriceValue, ratingStats]);

  const bestSellerCatalog = useMemo(
    () =>
      bestSellerIds
        .map((id) => products.find((p) => p.id === id))
        .filter((p): p is Product => Boolean(p)),
    [bestSellerIds, products],
  );

  const bestSellers = useMemo(() => bestSellerCatalog.slice(0, 8), [bestSellerCatalog]);

  const recentlyViewedProducts = useMemo(
    () =>
      recentlyViewed
        .map((id) => products.find((p) => p.id === id))
        .filter((p): p is Product => Boolean(p)),
    [recentlyViewed, products],
  );

  const saleProducts = useMemo(
    () =>
      products.filter(
        (p) => typeof p.compare_at_iqd === 'number' && p.compare_at_iqd > p.price_iqd,
      ),
    [products],
  );

  const homeReviewsShown = useMemo(
    () =>
      homeReviews
        .filter((r) => r.comment && r.comment.trim().length > 0)
        .map((r) => {
          const product = products.find((p) => p.id === r.product_id);
          if (!product) return null;
          return { ...r, productName: product.name };
        })
        .filter((r): r is HomeReview & { productName: string } => Boolean(r))
        .slice(0, 6),
    [homeReviews, products],
  );

  const soldOutFavorites = useMemo(
    () =>
      products
        .filter((p) => favorites.includes(p.id) && p.stock_quantity <= 0)
        .map((p) => ({ id: p.id, name: p.name })),
    [products, favorites],
  );
  const favSoldOutKey = soldOutFavorites.map((p) => p.name).join('، ');
  const showFavStockAlert = !loading && favSoldOutKey !== '' && favSoldOutKey !== favAlertHidden;

  const [stockAlertFocusId, setStockAlertFocusId] = useState<string | null>(null);
  const writeProductParam = (slug: string | null) => {
    try {
      const url = new URL(window.location.href);
      if (slug) url.searchParams.set('product', slug);
      else url.searchParams.delete('product');
      history.replaceState({}, '', `${url.pathname}${url.search}${url.hash}`);
    } catch {
      /* المتصفح لا يدعم history */
    }
  };
  const openProduct = (product: Product) => {
    setSelected(product);
    writeProductParam(product.slug);
  };
  const closeProduct = () => {
    setSelected(null);
    setStockAlertFocusId(null);
    writeProductParam(null);
  };
  const openSoldOutAlert = (id: string) => {
    const product = products.find((p) => p.id === id);
    if (!product) return;
    setStockAlertFocusId(id);
    openProduct(product);
  };

  const count = cart.reduce((n, l) => n + l.qty, 0);
  const subtotal = cart.reduce((n, l) => n + l.product.price_iqd * l.qty, 0);
  const deliveryFees = storeSettings?.delivery_fees || {};
  const freeShippingThreshold = Math.max(0, Number(storeSettings?.free_shipping_threshold) || 0);
  const freeShippingRemaining = Math.max(0, freeShippingThreshold - subtotal);
  const freeShippingProgress =
    freeShippingThreshold > 0 ? Math.min(100, Math.round((subtotal / freeShippingThreshold) * 100)) : 0;
  const priceStep = priceSpan >= 1000 ? 1000 : 1;
  const minPricePosition =
    priceSpan > 0 ? ((minPriceValue - priceBounds.min) / priceSpan) * 100 : 0;
  const maxPricePosition =
    priceSpan > 0 ? ((maxPriceValue - priceBounds.min) / priceSpan) * 100 : 100;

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
    closeProduct();
  };

  const reorder = (items: OrderItemRef[]) => {
    if (!Array.isArray(items) || items.length === 0) {
      notify('لا توجد قطع في هذا الطلب.', 'error');
      return;
    }
    let nextLines = cart;
    const skipped: string[] = [];
    let added = 0;
    for (const item of items) {
      const product = item.product_id
        ? products.find((p) => p.id === item.product_id)
        : undefined;
      const requestedQty = Math.max(1, Math.floor(Number(item.quantity) || 1));
      const name = product?.name || item.product_name || 'قطعة';
      if (!product || product.stock_quantity < 1) {
        skipped.push(name);
        continue;
      }
      const existing = nextLines.find((l) => l.product.id === product.id);
      const available = Math.min(product.stock_quantity, (existing?.qty || 0) + requestedQty);
      if (existing) {
        if (available <= existing.qty) {
          skipped.push(name);
          continue;
        }
        nextLines = nextLines.map((l) =>
          l.product.id === product.id ? { ...l, qty: available } : l,
        );
      } else {
        nextLines = [...nextLines, { product, qty: available }];
      }
      added++;
    }
    if (added > 0) {
      setCart(nextLines);
      setCartOpen(true);
      notify(
        skipped.length
          ? `أضيفت القطع المتاحة إلى الحقيبة. لم تتوفر: ${skipped.join('، ')}`
          : 'أضيفت قطع الطلب إلى الحقيبة.',
        skipped.length ? 'error' : 'ok',
      );
    } else {
      notify(
        skipped.length
          ? `لم تتوفر القطع المطلوبة: ${skipped.join('، ')}`
          : 'القطع من هذا الطلب غير متاحة حالياً.',
        'error',
      );
    }
  };

  const addAllFavorites = () => {
    const saved = products.filter((p) => favorites.includes(p.id));
    if (!saved.length) {
      notify('لا توجد قطع في المفضلة.', 'error');
      return;
    }
    let nextLines = cart;
    const skipped: string[] = [];
    let added = 0;
    for (const p of saved) {
      if (p.stock_quantity < 1) {
        skipped.push(p.name);
        continue;
      }
      const existing = nextLines.find((l) => l.product.id === p.id);
      if (existing) {
        if (existing.qty >= p.stock_quantity) {
          skipped.push(p.name);
          continue;
        }
        nextLines = nextLines.map((l) =>
          l.product.id === p.id ? { ...l, qty: Math.min(p.stock_quantity, l.qty + 1) } : l,
        );
      } else {
        nextLines = [...nextLines, { product: p, qty: 1 }];
      }
      added++;
    }
    if (added > 0) {
      setCart(nextLines);
      setCartOpen(true);
      notify(
        skipped.length
          ? `أضيفت القطع المتاحة إلى الحقيبة. لم تتوفر: ${skipped.join('، ')}`
          : 'أضيفت قطع المفضلة إلى الحقيبة.',
        skipped.length ? 'error' : 'ok',
      );
    } else {
      notify(
        skipped.length
          ? `لم تتوفر القطع التالية: ${skipped.join('، ')}`
          : 'لا توجد قطع متوفرة في المفضلة.',
        'error',
      );
    }
  };

  const cartShareMessage = () => {
    const lines = cart.map((l) =>
      pricesHiddenNow()
        ? `• ${l.product.name} × ${formatCount(l.qty)}`
        : `• ${l.product.name} × ${formatCount(l.qty)} — ${formatIQD(l.product.price_iqd * l.qty)}`,
    );
    const intro = 'مرحباً AT SILVER، هذه قطع في حقيبتي:\n';
    const link = `\n\nرابط المتجر: ${window.location.origin}/`;
    if (pricesHiddenNow()) {
      return `${intro}${lines.join('\n')}\n\nسيتم تأكيد السعر عند التواصل.${link}`;
    }
    return `${intro}${lines.join('\n')}\n\nالإجمالي التقديري: ${formatIQD(subtotal)}${link}`;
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

  const replaceFavorites = (ids: string[]) => {
    setFavorites(ids);
    try {
      localStorage.setItem('ats-favs', JSON.stringify(ids));
    } catch {
      /* التخزين غير متاح */
    }
  };

  // مزامنة المفضلة مع قاعدة البيانات للعميلة المسجلة، لتنتقل بين الأجهزة.
  const syncFavoriteRow = async (id: string, adding: boolean) => {
    if (!supabase) return;
    try {
      const { data } = await supabase.auth.getSession();
      const userId = data.session?.user?.id;
      if (!userId) return;
      if (adding) {
        await supabase.from('favorites').upsert({ user_id: userId, product_id: id });
      } else {
        await supabase
          .from('favorites')
          .delete()
          .eq('user_id', userId)
          .eq('product_id', id);
      }
    } catch {
      /* مزامنة صامتة: تبقى المفضلة محلية عند تعذر الاتصال */
    }
  };

  const toggleFav = (id: string) => {
    const adding = !favorites.includes(id);
    let next: string[] = favorites;
    setFavorites((f) => {
      next = f.includes(id) ? f.filter((x) => x !== id) : [...f, id];
      return next;
    });
    try {
      localStorage.setItem('ats-favs', JSON.stringify(next));
    } catch {
      /* التخزين غير متاح */
    }
    void syncFavoriteRow(id, adding);
  };

  const removeCompare = (id: string) =>
    setCompareIds((ids) => ids.filter((value) => value !== id));

  const toggleCompare = (id: string) => {
    if (compareIds.includes(id)) {
      removeCompare(id);
      return;
    }
    if (compareIds.length >= 3) {
      notify('يمكن مقارنة 3 قطع كحد أقصى.', 'error');
      return;
    }
    setCompareIds((ids) => [...ids, id]);
  };

  const waNumber = normalizeWhatsAppPhone(storeSettings?.phone, WA);
  const waLink = (text: string) => `https://wa.me/${waNumber}?text=${encodeURIComponent(text)}`;

  const jump = (id: string) => {
    setAdmin(false);
    setNavOpen(false);
    if (favPage || policiesPage || comparePage || faqPage || accountPage || trackPage || sizeGuidePage || offersPage || reviewsPage || bestSellersPage || carePage) {
      withViewTransition(() => {
        flushSync(() => {
          setFavPage(false);
          setPoliciesPage(false);
          setComparePage(false);
          setFaqPage(false);
          setAccountPage(false);
          setTrackPage(false);
          setSizeGuidePage(false);
          setOffersPage(false);
          setReviewsPage(false);
          setBestSellersPage(false);
          setCarePage(false);
        });
        history.pushState({}, '', '/');
        setPendingSection(id);
      });
      return;
    }
    scrollToSection(id);
  };

  const openAccount = () => {
    setAdmin(false);
    setNavOpen(false);
    withViewTransition(() => {
      flushSync(() => {
        setFavPage(false);
        setPoliciesPage(false);
        setComparePage(false);
        setFaqPage(false);
        setAccountPage(true);
        setTrackPage(false);
        setSizeGuidePage(false);
        setOffersPage(false);
        setReviewsPage(false);
        setBestSellersPage(false);
        setCarePage(false);
      });
      if (location.pathname !== '/account') history.pushState({}, '', '/account');
      scrollToTop();
    });
  };

  const openTrack = () => {
    setAdmin(false);
    setNavOpen(false);
    withViewTransition(() => {
      flushSync(() => {
        setFavPage(false);
        setPoliciesPage(false);
        setComparePage(false);
        setFaqPage(false);
        setAccountPage(false);
        setTrackPage(true);
        setSizeGuidePage(false);
        setOffersPage(false);
        setReviewsPage(false);
        setBestSellersPage(false);
        setCarePage(false);
      });
      if (location.pathname !== '/track') history.pushState({}, '', '/track');
      scrollToTop();
    });
  };

  const openFavorites = () => {
    setAdmin(false);
    setNavOpen(false);
    withViewTransition(() => {
      flushSync(() => {
        setFavPage(true);
        setPoliciesPage(false);
        setComparePage(false);
        setFaqPage(false);
        setSizeGuidePage(false);
        setOffersPage(false);
        setReviewsPage(false);
        setBestSellersPage(false);
        setCarePage(false);
      });
      if (location.pathname !== '/favorites') history.pushState({}, '', '/favorites');
      scrollToTop();
    });
  };

  const openPolicies = () => {
    setAdmin(false);
    setNavOpen(false);
    withViewTransition(() => {
      flushSync(() => {
        setFavPage(false);
        setPoliciesPage(true);
        setComparePage(false);
        setFaqPage(false);
        setSizeGuidePage(false);
        setOffersPage(false);
        setReviewsPage(false);
        setBestSellersPage(false);
        setCarePage(false);
      });
      if (location.pathname !== '/policies') history.pushState({}, '', '/policies');
      scrollToTop();
    });
  };

  const openCompare = () => {
    setAdmin(false);
    setNavOpen(false);
    withViewTransition(() => {
      flushSync(() => {
        setFavPage(false);
        setPoliciesPage(false);
        setComparePage(true);
        setFaqPage(false);
        setSizeGuidePage(false);
        setOffersPage(false);
        setReviewsPage(false);
        setBestSellersPage(false);
        setCarePage(false);
      });
      if (location.pathname !== '/compare') history.pushState({}, '', '/compare');
      scrollToTop();
    });
  };

  const openFaq = () => {
    setAdmin(false);
    setNavOpen(false);
    withViewTransition(() => {
      flushSync(() => {
        setFavPage(false);
        setPoliciesPage(false);
        setComparePage(false);
        setFaqPage(true);
        setSizeGuidePage(false);
        setOffersPage(false);
        setReviewsPage(false);
        setBestSellersPage(false);
        setCarePage(false);
      });
      if (location.pathname !== '/faq') history.pushState({}, '', '/faq');
      scrollToTop();
    });
  };

  const openOffers = () => {
    setAdmin(false);
    setNavOpen(false);
    withViewTransition(() => {
      flushSync(() => {
        setFavPage(false);
        setPoliciesPage(false);
        setComparePage(false);
        setFaqPage(false);
        setAccountPage(false);
        setTrackPage(false);
        setSizeGuidePage(false);
        setReviewsPage(false);
        setCarePage(false);
        setBestSellersPage(false);
        setOffersPage(true);
      });
      if (location.pathname !== '/offers') history.pushState({}, '', '/offers');
      scrollToTop();
    });
  };

  const openReviews = () => {
    setAdmin(false);
    setNavOpen(false);
    withViewTransition(() => {
      flushSync(() => {
        setFavPage(false);
        setPoliciesPage(false);
        setComparePage(false);
        setFaqPage(false);
        setAccountPage(false);
        setTrackPage(false);
        setSizeGuidePage(false);
        setOffersPage(false);
        setCarePage(false);
        setBestSellersPage(false);
        setReviewsPage(true);
      });
      if (location.pathname !== '/reviews') history.pushState({}, '', '/reviews');
      scrollToTop();
    });
  };

  const openBestSellers = () => {
    setAdmin(false);
    setNavOpen(false);
    withViewTransition(() => {
      flushSync(() => {
        setFavPage(false);
        setPoliciesPage(false);
        setComparePage(false);
        setFaqPage(false);
        setAccountPage(false);
        setTrackPage(false);
        setSizeGuidePage(false);
        setOffersPage(false);
        setReviewsPage(false);
        setCarePage(false);
        setBestSellersPage(true);
      });
      if (location.pathname !== '/best-sellers') history.pushState({}, '', '/best-sellers');
      scrollToTop();
    });
  };

  const openCare = () => {
    setAdmin(false);
    setNavOpen(false);
    withViewTransition(() => {
      flushSync(() => {
        setFavPage(false);
        setPoliciesPage(false);
        setComparePage(false);
        setFaqPage(false);
        setAccountPage(false);
        setTrackPage(false);
        setSizeGuidePage(false);
        setOffersPage(false);
        setReviewsPage(false);
        setBestSellersPage(false);
        setCarePage(true);
      });
      if (location.pathname !== '/care') history.pushState({}, '', '/care');
      scrollToTop();
    });
  };

  const openSizeGuide = () => {
    setAdmin(false);
    setNavOpen(false);
    withViewTransition(() => {
      flushSync(() => {
        setFavPage(false);
        setPoliciesPage(false);
        setComparePage(false);
        setFaqPage(false);
        setAccountPage(false);
        setTrackPage(false);
        setSizeGuidePage(true);
        setOffersPage(false);
        setReviewsPage(false);
        setBestSellersPage(false);
        setCarePage(false);
      });
      if (location.pathname !== '/size-guide') history.pushState({}, '', '/size-guide');
      scrollToTop();
    });
  };

  const openAdmin = () => {
    setNavOpen(false);
    history.pushState({}, '', '/admin');
    setAdmin(true);
    setFavPage(false);
    setPoliciesPage(false);
    setComparePage(false);
    setFaqPage(false);
    setAccountPage(false);
    setTrackPage(false);
    setSizeGuidePage(false);
    setOffersPage(false);
    setReviewsPage(false);
    setBestSellersPage(false);
    setCarePage(false);
    scrollToTop();
  };

  const resetFilters = () => {
    setCategory('all');
    setOnlyStock(false);
    setOnlyNew(false);
    setOnlyFavs(false);
    setSizeFilter('all');
    setWeightFilter('all');
    setMinPrice(null);
    setMaxPrice(null);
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
          setComparePage(false);
          setFaqPage(false);
          setSizeGuidePage(false);
          setOffersPage(false);
          setReviewsPage(false);
          setBestSellersPage(false);
          setCarePage(false);
        }}
        onSettingsSaved={(next) => setStoreSettings(next)}
        notify={notify}
        theme={theme}
        onToggleTheme={toggleTheme}
      />
    );

  const announcement =
    storeSettings?.announcement || 'توصيل إلى جميع محافظات العراق. الدفع عند الاستلام.';
  const instagramUrl = storeSettings?.instagram_url || 'https://www.instagram.com/a.t.silver/';
  const facebookUrl = storeSettings?.facebook_url || 'https://www.facebook.com/';
  const phone = storeSettings?.phone || '07804221305';

  return (
    <>
      {introPlaying && <IntroOverlay onDone={() => setIntroPlaying(false)} />}
      <ScrollProgress />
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
            <button onClick={openCompare} aria-current={comparePage ? 'page' : undefined}>المقارنة</button>
            <button onClick={openAccount} aria-current={accountPage ? 'page' : undefined}>حسابي</button>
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
            <button onClick={openAdmin}>لوحة الإدارة</button>
          </nav>
          <div className="header-actions">
            <ThemeToggle theme={theme} onToggle={toggleTheme} />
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
              {count > 0 && <b key={count} className="bag-count-pop">{formatCount(count)}</b>}
            </button>
          </div>
        </div>
      </header>

      <main id="main">
        {sizeGuidePage ? (
          <Suspense fallback={<RouteFallback />}>
            <SizeGuideView onShop={() => jump('shop')} />
          </Suspense>
        ) : reviewsPage ? (
          <Suspense fallback={<RouteFallback />}>
            <ReviewsView
              reviews={siteReviews}
              products={products}
              loading={loading || !siteReviewsLoaded}
              onOpen={openProduct}
              onShop={() => jump('shop')}
            />
          </Suspense>
        ) : bestSellersPage ? (
          <Suspense fallback={<RouteFallback />}>
            <BestSellersView
              products={bestSellerCatalog}
              favorites={favorites}
              compareIds={compareIds}
              ratings={ratingStats}
              loading={loading}
              onFav={toggleFav}
              onOpen={openProduct}
              onAdd={add}
              onCompare={toggleCompare}
              onShop={() => jump('shop')}
            />
          </Suspense>
        ) : offersPage ? (
          <Suspense fallback={<RouteFallback />}>
            <OffersView
              products={products}
              favorites={favorites}
              compareIds={compareIds}
              ratings={ratingStats}
              loading={loading}
              onFav={toggleFav}
              onOpen={openProduct}
              onAdd={add}
              onCompare={toggleCompare}
              onShop={() => jump('shop')}
            />
          </Suspense>
        ) : faqPage ? (
          <FaqView waLink={waLink} />
        ) : accountPage ? (
          <Suspense fallback={<RouteFallback />}>
            <AccountView
              products={products}
              favorites={favorites}
              compareIds={compareIds}
              ratings={ratingStats}
              onFavoritesReplace={replaceFavorites}
              onOpen={openProduct}
              onAdd={add}
              onCompare={toggleCompare}
              onReorder={reorder}
            />
          </Suspense>
        ) : trackPage ? (
          <Suspense fallback={<RouteFallback />}>
            <TrackView onReorder={reorder} />
          </Suspense>
        ) : carePage ? (
          <CareView waLink={waLink} />
        ) : policiesPage ? (
          <PoliciesView waLink={waLink} />
        ) : comparePage ? (
          <Suspense fallback={<RouteFallback />}>
            <CompareView
              products={products}
              compareIds={compareIds}
              loading={loading}
              onRemove={removeCompare}
              onShop={() => jump('shop')}
            />
          </Suspense>
        ) : favPage ? (
          <FavoritesView
            products={products}
            favorites={favorites}
            loading={loading}
            onFav={toggleFav}
            onOpen={openProduct}
            onAdd={add}
            onAddAll={addAllFavorites}
            onShop={() => jump('shop')}
            waLink={waLink}
            compareIds={compareIds}
            onCompare={toggleCompare}
            ratings={ratingStats}
          />
        ) : (
          <>
            <Hero onShop={() => jump('shop')} onCategories={() => jump('categories')} />

        <TrustStrip />

        <Categories
          products={products}
          loading={loading}
          onCategorySelect={(id) => {
            setCategory(id);
            setOnlyNew(false);
            jump('shop');
          }}
        />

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
                  <option value="rated">الأعلى تقييماً</option>
                  {!pricesHiddenNow() && (
                    <>
                      <option value="low">السعر: من الأقل</option>
                      <option value="high">السعر: من الأعلى</option>
                    </>
                  )}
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
              {availableWeights.length > 0 && (
                <div className="filter-group">
                  <h3>الوزن</h3>
                  <div className="filter-select">
                    <select
                      aria-label="الوزن"
                      value={weightFilter}
                      onChange={(e) => setWeightFilter(e.target.value)}
                    >
                      <option value="all">كل الأوزان</option>
                      {availableWeights.map((weight) => (
                        <option key={weight} value={String(weight)}>
                          {new Intl.NumberFormat('ar-IQ', { maximumFractionDigits: 2 }).format(weight)} غرام
                        </option>
                      ))}
                    </select>
                    <ChevronDown size={14} aria-hidden="true" />
                  </div>
                </div>
              )}
              {!pricesHiddenNow() && products.length > 0 && (
                <div className="filter-group">
                  <h3>نطاق السعر</h3>
                  <div className="price-range">
                    <div className="price-range-track" aria-hidden="true">
                      <span
                        style={{
                          insetInlineStart: `${minPricePosition}%`,
                          insetInlineEnd: `${100 - maxPricePosition}%`,
                        }}
                      />
                    </div>
                    <input
                      type="range"
                      aria-label="أقل سعر"
                      min={priceBounds.min}
                      max={priceBounds.max}
                      step={priceStep}
                      value={minPriceValue}
                      aria-valuetext={formatIQD(minPriceValue)}
                      onChange={(e) => setMinPrice(Math.min(Number(e.target.value), maxPriceValue))}
                    />
                    <input
                      type="range"
                      aria-label="أعلى سعر"
                      min={priceBounds.min}
                      max={priceBounds.max}
                      step={priceStep}
                      value={maxPriceValue}
                      aria-valuetext={formatIQD(maxPriceValue)}
                      onChange={(e) => setMaxPrice(Math.max(Number(e.target.value), minPriceValue))}
                    />
                  </div>
                  <div className="range-label">
                    <span>{formatIQD(minPriceValue)}</span>
                    <span>{formatIQD(maxPriceValue)}</span>
                  </div>
                </div>
              )}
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
              <div className="filter-guide-wrap">
                <button type="button" className="filter-guide-btn" onClick={openSizeGuide}>
                  <Ruler size={15} aria-hidden="true" /> دليل المقاسات
                </button>
              </div>
            </aside>

            <div className="catalog-main">
              {searchOpen && (
                <SearchBox
                  products={products}
                  query={query}
                  onQueryChange={setQuery}
                  onSelect={(product) => openProduct(product)}
                />
              )}
              {showFavStockAlert && (
                <div className="fav-stock-alert" role="status">
                  <div className="fav-stock-alert-body">
                    <span>هذه القطع من مفضلتك نفدت حالياً:</span>
                    <ul className="fav-stock-alert-list">
                      {soldOutFavorites.map((item) => (
                        <li key={item.id}>
                          <span>{item.name}</span>
                          <button type="button" onClick={() => openSoldOutAlert(item.id)}>
                            أعلميني عند التوفر
                          </button>
                        </li>
                      ))}
                    </ul>
                  </div>
                  <button
                    type="button"
                    aria-label="إخفاء التنبيه"
                    onClick={() => setFavAlertHidden(favSoldOutKey)}
                  >
                    <X size={15} />
                  </button>
                </div>
              )}
              {favPriceDrops.length > 0 && !pricesHiddenNow() && (
                <div className="fav-stock-alert fav-price-alert" role="status">
                  <div className="fav-stock-alert-body">
                    <span>انخفض سعر هذه القطع من مفضلتك:</span>
                    <ul className="fav-stock-alert-list">
                      {favPriceDrops.map((item) => {
                        const product = products.find((p) => p.id === item.id);
                        return (
                          <li key={item.id}>
                            <span>
                              {item.name} — <b>{formatIQD(item.newPrice)}</b>{' '}
                              <small className="fav-price-drop">
                                انخفاض {formatCount(item.percent)}%
                              </small>
                            </span>
                            {product && (
                              <button type="button" onClick={() => openProduct(product)}>
                                عرض القطعة
                              </button>
                            )}
                          </li>
                        );
                      })}
                    </ul>
                  </div>
                  <button
                    type="button"
                    aria-label="إخفاء تنبيه انخفاض السعر"
                    onClick={() => setFavPriceDrops([])}
                  >
                    <X size={15} />
                  </button>
                </div>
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
              ) : isDefaultView && groupedByType.length ? (
                groupedByType.map((group) => {
                  const isCollapsed = collapsedGroups.includes(group.category.id);
                  return (
                    <section className="type-group" key={group.category.id} id={`type-${group.category.slug}`}>
                      <Reveal className="type-group-head">
                        <button
                          type="button"
                          className="type-group-toggle"
                          aria-expanded={!isCollapsed}
                          aria-controls={`type-grid-${group.category.id}`}
                          onClick={() => toggleGroupCollapse(group.category.id)}
                        >
                          <h2>{group.category.name}</h2>
                          <span>{pieceCount(group.list.length)}</span>
                          <ChevronDown
                            size={18}
                            className={isCollapsed ? 'is-collapsed' : ''}
                            aria-hidden="true"
                          />
                        </button>
                      </Reveal>
                      <div id={`type-grid-${group.category.id}`} hidden={isCollapsed}>
                        <Reveal className="product-grid" variant="stagger">
                          {group.list.map((p) => (
                            <ProductCard
                              key={p.id}
                              product={p}
                              favorite={favorites.includes(p.id)}
                              compared={compareIds.includes(p.id)}
                              rating={ratingStats.get(p.id) || null}
                              onFav={() => toggleFav(p.id)}
                              onCompare={() => toggleCompare(p.id)}
                              onOpen={() => openProduct(p)}
                              onAdd={() => add(p)}
                            />
                          ))}
                        </Reveal>
                      </div>
                    </section>
                  );
                })
              ) : filtered.length ? (
                <Reveal className="product-grid" variant="stagger">
                  {filtered.map((p) => (
                    <ProductCard
                      key={p.id}
                      product={p}
                      favorite={favorites.includes(p.id)}
                      compared={compareIds.includes(p.id)}
                      rating={ratingStats.get(p.id) || null}
                      onFav={() => toggleFav(p.id)}
                      onCompare={() => toggleCompare(p.id)}
                      onOpen={() => openProduct(p)}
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

        {recentlyViewedProducts.length > 0 && !browseFiltersActive && (
          <section className="section recently-viewed" id="recently-viewed">
            <Reveal className="section-head recently-viewed-head">
              <div>
                <h2>شوهدت مؤخراً</h2>
                <span className="bestsellers-sub">آخر القطع التي فتحتها على هذا الجهاز</span>
              </div>
              <button type="button" className="link-btn" onClick={() => setRecentlyViewed([])}>
                مسح السجل
              </button>
            </Reveal>
            <Reveal className="product-grid" variant="stagger">
              {recentlyViewedProducts.map((p) => (
                <ProductCard
                  key={p.id}
                  product={p}
                  favorite={favorites.includes(p.id)}
                  compared={compareIds.includes(p.id)}
                  rating={ratingStats.get(p.id) || null}
                  onFav={() => toggleFav(p.id)}
                  onCompare={() => toggleCompare(p.id)}
                  onOpen={() => openProduct(p)}
                  onAdd={() => add(p)}
                />
              ))}
            </Reveal>
          </section>
        )}

        {!pricesHiddenNow() && saleProducts.length > 0 && (
          <section className="section offers" id="offers">
            <Reveal className="section-head bestsellers-head offers-head">
              <div>
                <h2>العروض</h2>
                <span className="bestsellers-sub">قطع مختارة بأسعار مخفضة</span>
              </div>
              <button type="button" className="link-btn" onClick={openOffers}>
                عرض كل العروض <ArrowLeft size={16} />
              </button>
            </Reveal>
            <Reveal className="product-grid" variant="stagger">
              {saleProducts.map((p) => (
                <ProductCard
                  key={p.id}
                  product={p}
                  favorite={favorites.includes(p.id)}
                  compared={compareIds.includes(p.id)}
                  rating={ratingStats.get(p.id) || null}
                  onFav={() => toggleFav(p.id)}
                  onCompare={() => toggleCompare(p.id)}
                  onOpen={() => openProduct(p)}
                  onAdd={() => add(p)}
                  showDiscount
                />
              ))}
            </Reveal>
          </section>
        )}

        <section className="section bestsellers" id="bestsellers">
          <Reveal className="section-head bestsellers-head offers-head">
            <div>
              <h2>الأكثر مبيعاً</h2>
              <span className="bestsellers-sub">حسب كميات الطلبات المؤكدة</span>
            </div>
            <button type="button" className="link-btn" onClick={openBestSellers}>
              عرض كل الأكثر مبيعاً <ArrowLeft size={16} />
            </button>
          </Reveal>
          {bestSellers.length ? (
            <Reveal className="product-grid bestseller-grid" variant="stagger">
              {bestSellers.map((p) => (
                <ProductCard
                  key={p.id}
                  product={p}
                  favorite={favorites.includes(p.id)}
                  compared={compareIds.includes(p.id)}
                  rating={ratingStats.get(p.id) || null}
                  onFav={() => toggleFav(p.id)}
                  onCompare={() => toggleCompare(p.id)}
                  onOpen={() => openProduct(p)}
                  onAdd={() => add(p)}
                />
              ))}
            </Reveal>
          ) : (
            <div className="empty-state">
              <p>تظهر هنا القطع الأكثر طلباً بعد تسجيل الطلبات المؤكدة.</p>
            </div>
          )}
        </section>

        {homeReviewsShown.length > 0 && (
          <section className="section home-reviews" id="reviews">
            <Reveal className="section-head bestsellers-head offers-head">
              <div>
                <h2>آراء العميلات</h2>
                <span className="bestsellers-sub">من تقييمات القطع المنشورة</span>
              </div>
              <button type="button" className="link-btn" onClick={openReviews}>
                عرض كل الآراء <ArrowLeft size={16} />
              </button>
            </Reveal>
            <Reveal className="home-reviews-grid" variant="stagger">
              {homeReviewsShown.map((review) => {
                const stat = ratingStats.get(review.product_id);
                const clean = review.comment.trim();
                const excerpt = clean.length > 180 ? `${clean.slice(0, 180).trimEnd()}…` : clean;
                return (
                  <article className="home-review-card" key={review.id}>
                    <span
                      className="stars"
                      aria-label={`تقييم ${formatCount(review.rating)} من 5`}
                    >
                      {formatStars(review.rating)}
                    </span>
                    <p>«{excerpt}»</p>
                    <div className="home-review-meta">
                      <b>{review.productName}</b>
                      {stat && stat.count > 0 ? (
                        <small>متوسط تقييم القطعة {formatAvg(stat.avg)} من 5</small>
                      ) : null}
                    </div>
                  </article>
                );
              })}
            </Reveal>
          </section>
        )}

        <section className="story" id="story">
          <Reveal className="story-media" variant="mask">
            <img
              src="/products/necklace-24.jpg"
              alt="لقطة قريبة لقلادة فضية مرصعة"
              loading="lazy"
              width={928}
              height={1152}
              data-parallax
            />
            <span className="media-note">من صور مجموعة القلادات</span>
          </Reveal>
          <Reveal className="story-copy">
            <h2>فضة إسترلينية<br />عيار 925</h2>
            <p>
              {pricesHiddenNow()
                ? 'AT SILVER متجر عراقي للإكسسوارات الفضية بتصاميم إيطالية. نعرض لكل قطعة صورتها ووصفها وتفاصيلها، ويسعدنا إخبارك بالسعر عبر واتساب قبل الطلب.'
                : 'AT SILVER متجر عراقي للإكسسوارات الفضية بتصاميم إيطالية. نعرض لكل قطعة صورتها ووصفها وسعرها بالدينار العراقي، ويمكنك سؤالنا عن أي تفصيل قبل الطلب.'}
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
          <Reveal className="gift-media" variant="mask">
            <img
              src="/gifts/gift-presentation.webp"
              alt="علبة هدية مع شريط وزهرة بيضاء"
              loading="lazy"
              width={1134}
              height={1387}
              data-parallax
            />
          </Reveal>
        </section>

        <InstagramFeed instagramUrl={instagramUrl} />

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

      <Footer
        instagramUrl={instagramUrl}
        facebookUrl={facebookUrl}
        phone={phone}
        waLink={waLink}
        jump={jump}
        openFavorites={openFavorites}
        favPage={favPage}
        setAdmin={setAdmin}
        setFavPage={setFavPage}
        setPoliciesPage={setPoliciesPage}
        history={history}
        setOnlyNew={setOnlyNew}
        openPolicies={openPolicies}
        policiesPage={policiesPage}
        openFaq={openFaq}
        faqPage={faqPage}
        openAccount={openAccount}
        accountPage={accountPage}
        openTrack={openTrack}
        trackPage={trackPage}
        openOffers={openOffers}
        offersPage={offersPage}
        openReviews={openReviews}
        reviewsPage={reviewsPage}
        openBestSellers={openBestSellers}
        bestSellersPage={bestSellersPage}
        openCare={openCare}
        carePage={carePage}
      />

      {cartOpen && (
        <>
          <div
            className={`scrim ${cartClosing ? 'is-closing' : ''}`}
            onClick={closeCart}
            aria-hidden="true"
          />
          <aside
            className={`drawer ${cartClosing ? 'is-closing' : ''}`}
            ref={cartDrawerRef}
            role="dialog"
            aria-modal="true"
            aria-label="حقيبة التسوق"
          >
            <div className="drawer-head">
              <h2>الحقيبة <span>{pieceCount(count)}</span></h2>
              <button className="icon-btn" aria-label="إغلاق الحقيبة" onClick={closeCart}>
                <X size={20} />
              </button>
            </div>
            {cart.length ? (
              <>
                <div className="cart-lines" data-lenis-prevent>
                  {cart.map((l) => (
                    <div
                      className={`cart-line ${removingLineId === l.product.id ? 'is-removing' : ''}`}
                      key={l.product.id}
                    >
                      <button
                        className="cart-image"
                        aria-label={`عرض ${l.product.name}`}
                        onClick={() => {
                          openProduct(l.product);
                          setCartOpen(false);
                        }}
                      >
                        <img
                          className={isStoryImage(imageUrl(l.product)) ? 'story-fit' : undefined}
                          src={imageUrl(l.product)}
                          alt=""
                          width={900}
                          height={1200}
                        />
                      </button>
                      <div className="cart-info">
                        <button
                          className="cart-name"
                          onClick={() => {
                            openProduct(l.product);
                            setCartOpen(false);
                          }}
                        >
                          {l.product.name}
                        </button>
                        <span className="cart-price">{pricesHiddenNow() ? PRICE_ON_REQUEST : formatIQD(l.product.price_iqd)}</span>
                        <div className="qty-control">
                          <button
                            aria-label="تقليل الكمية"
                            onClick={() => (l.qty === 1 ? removeLine(l.product.id) : changeQty(l.product.id, -1))}
                          >
                            <Minus size={14} />
                          </button>
                          <span key={l.qty} className="qty-pop">{formatCount(l.qty)}</span>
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
                        onClick={() => removeLine(l.product.id)}
                      >
                        <Trash2 size={17} />
                      </button>
                    </div>
                  ))}
                </div>
                <div className="drawer-foot">
                  {!pricesHiddenNow() && freeShippingThreshold > 0 && (
                    <div className={`free-shipping-progress ${freeShippingRemaining === 0 ? 'is-complete' : ''}`}>
                      <p>
                        {freeShippingRemaining > 0 ? (
                          <>
                            أضيفي بـ <b>{formatIQD(freeShippingRemaining)}</b> للحصول على شحن مجاني.
                          </>
                        ) : (
                          <>
                            <Truck size={15} /> حصلتِ على الشحن المجاني.
                          </>
                        )}
                      </p>
                      <div
                        className="free-shipping-bar"
                        role="progressbar"
                        aria-valuemin={0}
                        aria-valuemax={100}
                        aria-valuenow={freeShippingProgress}
                        aria-label="التقدم نحو الشحن المجاني"
                      >
                        <span style={{ width: `${freeShippingProgress}%` }} />
                      </div>
                    </div>
                  )}
                  {pricesHiddenNow() ? (
                    <p className="drawer-note">سيتم تأكيد السعر النهائي ورسوم التوصيل معك عند إتمام الطلب.</p>
                  ) : (
                    <>
                      <div className="subtotal">
                        <span>المجموع الفرعي</span>
                        <b key={subtotal} className="subtotal-pop">{formatIQD(subtotal)}</b>
                      </div>
                      <p className="drawer-note">تُحسب رسوم التوصيل حسب المحافظة عند إتمام الطلب.</p>
                    </>
                  )}
                  <button
                    className="button dark full"
                    onClick={() => {
                      setCheckout(true);
                      closeCart();
                    }}
                  >
                    إتمام الطلب <ArrowLeft size={17} />
                  </button>
                  <a
                    className="button outline full cart-wa-share"
                    href={waLink(cartShareMessage())}
                    target="_blank"
                    rel="noreferrer"
                  >
                    <MessageCircle size={16} aria-hidden="true" /> إرسال الحقيبة عبر واتساب
                  </a>
                  <button className="continue-link" onClick={closeCart}>متابعة التسوق</button>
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
                    closeCart();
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
        <Suspense fallback={null}>
          <ProductModal
            key={selected.id}
            product={selected}
            products={products}
            onSelect={openProduct}
            onClose={closeProduct}
            onAdd={add}
            favorite={favorites.includes(selected.id)}
            onFav={() => toggleFav(selected.id)}
            compared={compareIds.includes(selected.id)}
            onCompare={() => toggleCompare(selected.id)}
            waLink={waLink}
            rating={ratingStats.get(selected.id) || null}
            openAlertBox={stockAlertFocusId === selected.id}
            onSizeGuide={() => {
              closeProduct();
              openSizeGuide();
            }}
            onCare={() => {
              closeProduct();
              openCare();
            }}
          />
        </Suspense>
      )}

      {checkout && (
        <Suspense fallback={null}>
        <Checkout
          cart={cart}
          subtotal={subtotal}
          deliveryFees={deliveryFees}
          freeShippingThreshold={freeShippingThreshold}
          deliveryNote={storeSettings?.delivery_note || ''}
          onClose={() => setCheckout(false)}
          onOrder={async (data) => {
            if (!supabase) {
              const baseDemoFee = Number(deliveryFees[data.gov] ?? deliveryFees.default) || 0;
              const demoFee = deliveryFeeFor(subtotal, freeShippingThreshold, baseDemoFee);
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
                (pricesHiddenNow()
                  ? cart.map((l) => `• ${l.product.name} × ${l.qty}`).join('\n') +
                    `\n\nسيتم تأكيد السعر عند التواصل.\nالدفع: نقداً عند الاستلام`
                  : cart.map((l) => `• ${l.product.name} × ${l.qty} بسعر ${formatIQD(l.product.price_iqd * l.qty)}`).join('\n') +
                    `\n\nالإجمالي التقديري: ${formatIQD(subtotal + demoFee)}\nالدفع: نقداً عند الاستلام`);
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
              const fallbackDeliveryFee = Number(deliveryFees[data.gov] ?? deliveryFees.default) || 0;
              const savedFee =
                order?.delivery_fee_iqd != null && Number.isFinite(Number(order.delivery_fee_iqd))
                  ? Number(order.delivery_fee_iqd)
                  : freeShippingThreshold > 0 && subtotal >= freeShippingThreshold
                    ? 0
                    : fallbackDeliveryFee;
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
                (pricesHiddenNow()
                  ? cart.map((l) => `• ${l.product.name} × ${l.qty}`).join('\n')
                  : cart.map((l) => `• ${l.product.name} × ${l.qty} بسعر ${formatIQD(l.product.price_iqd * l.qty)}`).join('\n') +
                    (savedDiscount > 0 ? `\n\nالخصم: -${formatIQD(savedDiscount)}` : '')) +
                (savedGiftWrap
                  ? `\n\nتغليف الهدية: نعم` +
                    (savedGiftMessage ? `\nرسالة البطاقة: ${savedGiftMessage}` : '')
                  : '') +
                (pricesHiddenNow()
                  ? `\n\nسيتم تأكيد السعر النهائي معك عبر واتساب.\nالدفع: نقداً عند الاستلام`
                  : `\n\nالإجمالي: ${formatIQD(orderTotal)}\nالدفع: نقداً عند الاستلام`);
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
        </Suspense>
      )}

      {toast && (
        <div className={`toast ${toast.kind === 'error' ? 'toast-error' : ''}`} role="status">
          {toast.kind === 'error' ? <AlertCircle size={19} /> : <CheckCircle2 size={19} />} {toast.text}
        </div>
      )}

      {orderConfirmation && (
        <div
          className="modal-scrim"
          onMouseDown={closeOrderSuccess}
          role="presentation"
        >
          <div
            className="order-success"
            ref={orderSuccessRef}
            role="dialog"
            aria-modal="true"
            aria-labelledby="order-success-title"
            data-lenis-prevent
            onMouseDown={(e) => e.stopPropagation()}
          >
            <button
              className="modal-close icon-btn"
              aria-label="إغلاق"
              onClick={closeOrderSuccess}
            >
              <X size={20} />
            </button>
            <CheckCircle2 size={44} aria-hidden="true" />
            <h2 id="order-success-title">تم تسجيل الطلب</h2>
            <p>
              {pricesHiddenNow()
                ? 'سيتصل بك فريق المتجر لتأكيد السعر والتوصيل والدفع عند الاستلام.'
                : 'سيتصل بك فريق المتجر لتأكيد التوصيل والدفع عند الاستلام.'}
            </p>
            <div className="order-number">
              <span>رقم الطلب</span>
              <b dir="ltr">{orderConfirmation}</b>
            </div>
            {!pricesHiddenNow() && (
              <div className="order-success-fee">
                <span>رسوم التوصيل</span>
                <b>{orderDeliveryFee === null ? 'تُحدد عند التأكيد' : formatIQD(orderDeliveryFee)}</b>
              </div>
            )}
            <button className="track-link" onClick={() => setTrackingOpen(true)}>
              <Package size={17} /> تتبّع الطلب
            </button>
            <a className="button outline full" href={waLink(whatsAppConfirmation)} target="_blank" rel="noreferrer">
              <MessageCircle size={17} /> إرسال التفاصيل عبر واتساب
            </a>
            <button
              className="button dark full"
              onClick={closeOrderSuccess}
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
          onReorder={(items) => {
            setTrackingOpen(false);
            reorder(items);
          }}
        />
      )}
    </>
  );
}


type AdminProps = {
  products: Product[];
  setProducts: Dispatch<SetStateAction<Product[]>>;
  onBack: () => void;
  onSettingsSaved: (settings: StoreSettings) => void;
  notify: (text: string, kind?: 'ok' | 'error') => void;
  theme: Theme;
  onToggleTheme: (event: MouseEvent<HTMLButtonElement>) => void;
};

function Admin({ products, setProducts, onBack, onSettingsSaved, notify, theme, onToggleTheme }: AdminProps) {
  const [user, setUser] = useState<{ id: string } | null>(null);
  const [checking, setChecking] = useState(true);
  const [tab, setTab] = useState('overview');
  const [orders, setOrders] = useState<any[]>([]);
  const [lastSeen, setLastSeen] = useState<string>(() => {
    try {
      return localStorage.getItem('ats-orders-last-seen') || '';
    } catch {
      return '';
    }
  });
  const [lastReturnsSeen, setLastReturnsSeen] = useState<string>(() => {
    try {
      return localStorage.getItem('ats-returns-last-seen') || '';
    } catch {
      return '';
    }
  });
  const [stockAlerts, setStockAlerts] = useState<any[]>([]);
  const [adminReviews, setAdminReviews] = useState<any[]>([]);
  const [replyDrafts, setReplyDrafts] = useState<Record<string, string>>({});
  const [replySaving, setReplySaving] = useState<string | null>(null);
  const [reviewQuery, setReviewQuery] = useState('');
  const [reviewFilter, setReviewFilter] = useState('all');
  const [savedCartRows, setSavedCartRows] = useState<any[]>([]);
  const [cartProfiles, setCartProfiles] = useState<Record<string, { name: string; phone: string }>>({});
  const [coupons, setCoupons] = useState<Coupon[]>([]);
  const [customers, setCustomers] = useState<any[]>([]);
  const [movements, setMovements] = useState<any[]>([]);
  const [movementQuery, setMovementQuery] = useState('');
  const [adminCategories, setAdminCategories] = useState<any[]>([]);
  const [editingCategory, setEditingCategory] = useState<any | null>(null);
  const [activityLogs, setActivityLogs] = useState<any[]>([]);
  const [activityQuery, setActivityQuery] = useState('');
  const [activityEntity, setActivityEntity] = useState('all');
  const [editingCoupon, setEditingCoupon] = useState<Coupon | null>(null);
  const [customerQuery, setCustomerQuery] = useState('');
  const [returnRequests, setReturnRequests] = useState<any[]>([]);
  const [returnBusy, setReturnBusy] = useState<string | null>(null);
  const [returnFilter, setReturnFilter] = useState('all');
  const [selectedProducts, setSelectedProducts] = useState<string[]>([]);
  const [bulkBusy, setBulkBusy] = useState(false);
  const [expandedCustomer, setExpandedCustomer] = useState<string | null>(null);
  const [customerDetailOrder, setCustomerDetailOrder] = useState<any | null>(null);
  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [passwordSaving, setPasswordSaving] = useState(false);
  const [passwordError, setPasswordError] = useState('');
  const [editing, setEditing] = useState<Product | null>(null);
  const [lowStockOnly, setLowStockOnly] = useState(false);
  const [productQuery, setProductQuery] = useState('');
  const [productCategoryFilter, setProductCategoryFilter] = useState('all');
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
    free_shipping_threshold: 0,
    show_prices: false,
    delivery_note: '',
    announcement: '',
    logo_url: '',
    homepage_banners: [],
  });
  const editingCategoryRef = useRef<HTMLDivElement>(null);
  const editingProductRef = useRef<HTMLDivElement>(null);

  useFocusTrap(Boolean(editingCategory), editingCategoryRef, () => setEditingCategory(null), 'input:not([disabled])');
  useFocusTrap(Boolean(editing), editingProductRef, () => setEditing(null), 'input:not([disabled])');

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
    supabase
      .from('stock_alerts')
      .select('*,product:products(name,sku,images,slug)')
      .order('sent', { ascending: true })
      .order('created_at', { ascending: false })
      .then(({ data }) => {
        if (data) setStockAlerts(data);
      });
    supabase
      .from('categories')
      .select('*')
      .order('sort_order', { ascending: true })
      .then(({ data }) => {
        if (data) setAdminCategories(data);
      });
    supabase
      .from('inventory_movements')
      .select('id, product_id, delta, reason, created_at, product:products(name, sku)')
      .order('created_at', { ascending: false })
      .limit(100)
      .then(({ data, error }) => {
        if (!error && data) setMovements(data);
      });
    supabase
      .from('customers')
      .select('id,full_name,phone,created_at')
      .order('created_at', { ascending: false })
      .then(({ data }) => {
        if (data) setCustomers(data);
      });
    supabase
      .from('coupons')
      .select('*')
      .order('created_at', { ascending: false })
      .then(({ data }) => {
        if (data) setCoupons(data as Coupon[]);
      });
    supabase
      .from('return_requests')
      .select('*')
      .order('created_at', { ascending: false })
      .then(({ data, error }) => {
        if (!error && data) setReturnRequests(data);
      });
    supabase
      .from('product_reviews')
      .select('*,product:products(name)')
      .order('created_at', { ascending: false })
      .then(({ data }) => {
        if (data) setAdminReviews(data);
      });
    supabase
      .from('customer_carts')
      .select('user_id, product_id, qty, updated_at, product:products(name, price_iqd, sku)')
      .order('updated_at', { ascending: false })
      .then(async ({ data }) => {
        if (!data) return;
        const client = supabase;
        if (!client) return;
        setSavedCartRows(data);
        const ids = Array.from(new Set(data.map((row: any) => row.user_id).filter(Boolean)));
        if (!ids.length) {
          setCartProfiles({});
          return;
        }
        const { data: profiles } = await client
          .from('profiles')
          .select('id, name, phone')
          .in('id', ids);
        const map: Record<string, { name: string; phone: string }> = {};
        for (const profile of profiles || []) {
          const row = profile as { id: string; name?: string | null; phone?: string | null };
          map[row.id] = { name: row.name || '', phone: row.phone || '' };
        }
        setCartProfiles(map);
      });
  }, [user]);

  useEffect(() => {
    if (tab !== 'orders') return;
    const now = new Date().toISOString();
    setLastSeen(now);
    setLastReturnsSeen(now);
    try {
      localStorage.setItem('ats-orders-last-seen', now);
      localStorage.setItem('ats-returns-last-seen', now);
    } catch {
      /* التخزين غير متاح */
    }
  }, [tab]);

  useEffect(() => {
    if (tab !== 'activity' || !supabase) return;
    supabase
      .from('admin_activity_logs')
      .select('*')
      .order('created_at', { ascending: false })
      .limit(300)
      .then(({ data, error }) => {
        if (!error && data) setActivityLogs(data);
      });
  }, [tab]);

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
    const current = orders.find((o) => o.id === id)?.status;
    if (current && !canTransitionOrderStatus(current, status)) {
      notify('انتقال حالة الطلب غير مسموح.', 'error');
      return;
    }
    const { error } = await supabase!.from('orders').update({ status }).eq('id', id);
    if (error) {
      notify('تعذر تحديث حالة الطلب.', 'error');
      return;
    }
    setOrders((o) => o.map((x) => (x.id === id ? { ...x, status } : x)));
    notify('تم تحديث حالة الطلب.');
  };

  const updateOrderNote = (id: string, admin_note: string | null) => {
    setOrders((list) => list.map((x) => (x.id === id ? { ...x, admin_note } : x)));
  };

  const updateReturnStatus = async (id: string, status: 'pending' | 'approved' | 'rejected') => {
    if (!supabase || returnBusy === id) return;
    setReturnBusy(id);
    const { error } = await supabase
      .from('return_requests')
      .update({ status, updated_at: new Date().toISOString() })
      .eq('id', id);
    setReturnBusy(null);
    if (error) {
      notify('تعذر تحديث حالة طلب الاسترجاع.', 'error');
      return;
    }
    setReturnRequests((list) => list.map((r) => (r.id === id ? { ...r, status } : r)));
    notify('تم تحديث حالة طلب الاسترجاع.');
  };

  const returnDecisionWaLink = (request: any, linkedOrder: any) => {
    const digits = String(linkedOrder?.phone || '').replace(/\D/g, '');
    if (!digits) return '';
    const intl = digits.startsWith('964') ? digits : `964${digits.replace(/^0/, '')}`;
    const storeName = settings?.store_name || 'AT SILVER';
    const typeLabel = request.request_type === 'exchange' ? 'الاستبدال' : 'الاسترجاع';
    const decisionLabel = request.status === 'approved' ? 'مقبول' : 'مرفوض';
    const customerName = linkedOrder?.customer_name || 'العميلة';
    const text =
      `مرحباً ${customerName}،\n` +
      `نود إبلاغك بقرار طلب ${typeLabel} الخاص بالطلب ${request.order_number}:\n` +
      `القرار: ${decisionLabel}\n` +
      `مع تحيات ${storeName}`;
    return `https://wa.me/${intl}?text=${encodeURIComponent(text)}`;
  };

  const markStockAlertSent = async (id: string) => {
    const sentAt = new Date().toISOString();
    const { error } = await supabase!
      .from('stock_alerts')
      .update({ sent: true, sent_at: sentAt })
      .eq('id', id);
    if (error) {
      notify('تعذر تحديث طلب الإشعار.', 'error');
      return;
    }
    setStockAlerts((alerts) =>
      alerts.map((alert) => (alert.id === id ? { ...alert, sent: true, sent_at: sentAt } : alert)),
    );
    notify('تم تعليم الطلب كمرسل.');
  };

  const stockAlertWaLink = (alert: any) => {
    const digits = String(alert.phone || '').replace(/\D/g, '');
    if (!digits) return '';
    const intl = digits.startsWith('964') ? digits : `964${digits.replace(/^0/, '')}`;
    const productName = alert.product?.name || 'القطعة';
    const slug = alert.product?.slug;
    const productUrl = slug
      ? `${window.location.origin}/?product=${encodeURIComponent(slug)}`
      : `${window.location.origin}/`;
    const text = `مرحباً، القطعة «${productName}» متوفرة الآن.\nرابط القطعة: ${productUrl}`;
    return `https://wa.me/${intl}?text=${encodeURIComponent(text)}`;
  };

  const toggleReviewVisibility = async (review: any) => {
    const { error } = await supabase!
      .from('product_reviews')
      .update({ is_visible: !review.is_visible })
      .eq('id', review.id);
    if (error) {
      notify('تعذر تحديث التقييم.', 'error');
      return;
    }
    setAdminReviews((list) =>
      list.map((item) => (item.id === review.id ? { ...item, is_visible: !review.is_visible } : item)),
    );
    notify(review.is_visible ? 'أُخفي التقييم.' : 'أُظهر التقييم.');
  };

  const saveReviewReply = async (review: any, clear = false) => {
    if (!supabase || replySaving) return;
    const value = clear ? '' : (replyDrafts[review.id] ?? review.admin_reply ?? '').trim();
    if (!clear && value.length > 500) {
      notify('رد المتجر يجب ألا يتجاوز 500 حرف.', 'error');
      return;
    }
    setReplySaving(review.id);
    const { error } = await supabase
      .from('product_reviews')
      .update({ admin_reply: value || null })
      .eq('id', review.id);
    setReplySaving(null);
    if (error) {
      notify('تعذر حفظ الرد. حاولي مرة أخرى.', 'error');
      return;
    }
    setAdminReviews((list) =>
      list.map((item) => (item.id === review.id ? { ...item, admin_reply: value || null } : item)),
    );
    setReplyDrafts((drafts) => {
      const next = { ...drafts };
      delete next[review.id];
      return next;
    });
    notify(clear ? 'تم مسح الرد.' : 'تم حفظ الرد.');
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
    const zoomValue = String(f.get('img_zoom') || '').trim();
    const imgZoom = zoomValue === '' ? null : Number(zoomValue);
    if (imgZoom !== null && (!Number.isFinite(imgZoom) || imgZoom < 1 || imgZoom > 4)) {
      notify('تكبير الصورة يجب أن يكون بين 1 و4.', 'error');
      return;
    }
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
      img_pos: String(f.get('img_pos') || '') || null,
      img_zoom: imgZoom,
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

  const refreshAdminCategories = async () => {
    if (!supabase) return;
    const { data } = await supabase.from('categories').select('*').order('sort_order', { ascending: true });
    if (data) {
      setAdminCategories(data);
      setStoreCategories(data.filter((c) => c.is_active) as Category[]);
    }
  };

  const saveCategory = async (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    if (!supabase) return;
    const f = new FormData(e.currentTarget);
    const id = editingCategory?.id || String(f.get('id') || '').trim().toLowerCase();
    const name = String(f.get('name') || '').trim();
    if (!isValidSlug(id)) {
      notify('المعرّف يجب أن يحتوي أحرفاً إنجليزية صغيرة وأرقاماً وشرطات فقط.', 'error');
      return;
    }
    if (name.length < 2) {
      notify('أدخلي اسم التصنيف.', 'error');
      return;
    }
    const sortValue = Number(String(f.get('sort_order') || '0').trim());
    if (!Number.isInteger(sortValue) || sortValue < 0 || sortValue > 9999) {
      notify('ترتيب العرض يجب أن يكون رقماً صحيحاً بين 0 و9999.', 'error');
      return;
    }
    const payload = {
      id,
      slug: id,
      name,
      name_en: String(f.get('name_en') || '').trim() || null,
      description_ar: String(f.get('description_ar') || '').trim() || null,
      description_en: String(f.get('description_en') || '').trim() || null,
      image_url: String(f.get('image_url') || '').trim() || null,
      sort_order: sortValue,
      is_active: f.get('is_active') === 'on',
      updated_at: new Date().toISOString(),
    };
    const req = editingCategory
      ? supabase.from('categories').update(payload).eq('id', editingCategory.id)
      : supabase.from('categories').insert(payload);
    const { error } = await req;
    if (error) {
      notify(error.code === '23505' ? 'هذا المعرّف مستخدم لتصنيف آخر.' : error.message, 'error');
      return;
    }
    await refreshAdminCategories();
    setEditingCategory(null);
    notify('تم حفظ التصنيف.');
  };

  const deleteCategory = async (c: any) => {
    const count = products.filter((p) => p.category_id === c.id).length;
    if (count > 0) {
      notify(`لا يمكن حذف التصنيف لوجود ${formatCount(count)} منتج فيه. انقلي المنتجات أولاً.`, 'error');
      return;
    }
    if (!confirm(`حذف التصنيف ${c.name}؟`)) return;
    const { error } = await supabase!.from('categories').delete().eq('id', c.id);
    if (error) {
      notify(error.message, 'error');
      return;
    }
    await refreshAdminCategories();
    notify('تم حذف التصنيف.');
  };

  const createCoupon = async (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    if (!supabase) return;
    const form = e.currentTarget;
    const f = new FormData(form);
    const code = String(f.get('code') || '').trim().toUpperCase();
    const discountType = String(f.get('discount_type') || 'percent') as Coupon['discount_type'];
    const valueRaw = String(f.get('discount_value') || '').trim();
    const discountValue = Number(valueRaw);
    const limitRaw = String(f.get('usage_limit') || '').trim();
    const usageLimit = limitRaw === '' ? null : Number(limitRaw);
    const expiresRaw = String(f.get('expires_at') || '').trim();
    const startsRaw = String(f.get('starts_at') || '').trim();
    const minOrderRaw = String(f.get('min_order_iqd') || '').trim();
    const minOrder = minOrderRaw === '' ? null : Number(minOrderRaw);
    const maxRaw = String(f.get('max_discount_iqd') || '').trim();
    const maxDiscount = maxRaw === '' ? null : Number(maxRaw);
    const perCustomerRaw = String(f.get('per_customer_limit') || '').trim();
    const perCustomer = perCustomerRaw === '' ? null : Number(perCustomerRaw);
    const oncePerCustomer = f.get('once_per_customer') === 'on';
    const firstOrderOnly = f.get('first_order_only') === 'on';
    if (code.length < 2 || code.length > 40) {
      notify('أدخلي كوداً بين حرفين و40 حرفاً.', 'error');
      return;
    }
    if (!['percent', 'amount'].includes(discountType)) {
      notify('نوع الخصم غير صالح.', 'error');
      return;
    }
    if (valueRaw === '' || !Number.isFinite(discountValue) || discountValue <= 0) {
      notify('أدخلي قيمة خصم صحيحة.', 'error');
      return;
    }
    if (discountType === 'percent' && discountValue > 100) {
      notify('نسبة الخصم يجب ألا تتجاوز 100%.', 'error');
      return;
    }
    if (
      usageLimit !== null &&
      (!Number.isFinite(usageLimit) || !Number.isInteger(usageLimit) || usageLimit < 1)
    ) {
      notify('حد الاستخدام يجب أن يكون رقماً صحيحاً موجباً.', 'error');
      return;
    }
    if (
      minOrder !== null &&
      (!Number.isFinite(minOrder) || !Number.isInteger(minOrder) || minOrder <= 0)
    ) {
      notify('الحد الأدنى للطلب يجب أن يكون رقماً صحيحاً موجباً.', 'error');
      return;
    }
    let expiresAt: string | null = null;
    if (expiresRaw) {
      const date = new Date(expiresRaw);
      if (Number.isNaN(date.getTime())) {
        notify('تاريخ الانتهاء غير صالح.', 'error');
        return;
      }
      expiresAt = date.toISOString();
    }
    let startsAt: string | null = null;
    if (startsRaw) {
      const date = new Date(startsRaw);
      if (Number.isNaN(date.getTime())) {
        notify('تاريخ البداية غير صالح.', 'error');
        return;
      }
      startsAt = date.toISOString();
    }
    if (startsAt && expiresAt && new Date(startsAt).getTime() >= new Date(expiresAt).getTime()) {
      notify('تاريخ البداية يجب أن يكون قبل تاريخ الانتهاء.', 'error');
      return;
    }
    if (
      maxDiscount !== null &&
      (!Number.isFinite(maxDiscount) || !Number.isInteger(maxDiscount) || maxDiscount <= 0)
    ) {
      notify('أدخلي حداً أقصى صحيحاً للخصم.', 'error');
      return;
    }
    if (
      perCustomer !== null &&
      (!Number.isFinite(perCustomer) || !Number.isInteger(perCustomer) || perCustomer < 1)
    ) {
      notify('حد الاستخدام لكل عميلة يجب أن يكون رقماً صحيحاً موجباً.', 'error');
      return;
    }
    const payload = {
      code,
      discount_type: discountType,
      discount_value: discountValue,
      starts_at: startsAt,
      expires_at: expiresAt,
      usage_limit: usageLimit,
      min_order_iqd: minOrder,
      max_discount_iqd: maxDiscount,
      per_customer_limit: perCustomer,
      once_per_customer: oncePerCustomer,
      first_order_only: firstOrderOnly,
      is_active: editingCoupon ? editingCoupon.is_active : true,
    };
    const { data, error } = editingCoupon
      ? await supabase.from('coupons').update(payload).eq('id', editingCoupon.id).select().single()
      : await supabase.from('coupons').insert(payload).select().single();
    if (error) {
      notify(error.code === '23505' ? 'هذا الكود موجود مسبقاً.' : error.message, 'error');
      return;
    }
    setCoupons((list) =>
      editingCoupon
        ? list.map((item) => (item.id === editingCoupon.id ? (data as Coupon) : item))
        : [data as Coupon, ...list],
    );
    setEditingCoupon(null);
    form.reset();
    notify(editingCoupon ? 'تم تحديث كود الخصم.' : 'تم إنشاء كود الخصم.');
  };

  const toggleCoupon = async (coupon: Coupon) => {
    const { error } = await supabase!
      .from('coupons')
      .update({ is_active: !coupon.is_active })
      .eq('id', coupon.id);
    if (error) {
      notify(error.message, 'error');
      return;
    }
    setCoupons((list) =>
      list.map((item) => (item.id === coupon.id ? { ...item, is_active: !coupon.is_active } : item)),
    );
    notify(coupon.is_active ? 'تم إيقاف الكود.' : 'تم تفعيل الكود.');
  };

  const deleteCoupon = async (coupon: Coupon) => {
    if (!confirm(`حذف كود ${coupon.code}؟`)) return;
    const { error } = await supabase!.from('coupons').delete().eq('id', coupon.id);
    if (error) {
      notify(error.message, 'error');
      return;
    }
    setCoupons((list) => list.filter((item) => item.id !== coupon.id));
    notify('تم حذف كود الخصم.');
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
    const deliveryFees: Record<string, number | null> = {};
    for (let index = 0; index < governorates.length; index += 1) {
      const raw = String(f.get(`fee_${index}`) ?? '').trim();
      if (raw === '') {
        deliveryFees[governorates[index]] = null;
        continue;
      }
      const value = Number(raw);
      if (
        !Number.isFinite(value) ||
        !Number.isInteger(value) ||
        value < 0 ||
        value > 1000000
      ) {
        notify('أدخلي أجور توصيل صحيحة لكل محافظة أو اتركي الحقل فارغاً لتعطيلها.', 'error');
        return;
      }
      deliveryFees[governorates[index]] = value;
    }
    const thresholdRaw = String(f.get('free_shipping_threshold') ?? '').trim();
    const freeShippingThresholdValue = Number(thresholdRaw);
    if (
      thresholdRaw === '' ||
      !Number.isFinite(freeShippingThresholdValue) ||
      !Number.isInteger(freeShippingThresholdValue) ||
      freeShippingThresholdValue < 0 ||
      freeShippingThresholdValue > 100000000
    ) {
      notify('أدخلي حداً صحيحاً للشحن المجاني.', 'error');
      return;
    }
    const next = {
      store_name: String(f.get('store_name')),
      phone: String(f.get('phone')),
      instagram_url: String(f.get('instagram_url')),
      facebook_url: String(f.get('facebook_url')),
      delivery_fees: deliveryFees,
      free_shipping_threshold: freeShippingThresholdValue,
      show_prices: f.get('show_prices') === 'on',
      delivery_note: String(f.get('delivery_note') || '').trim(),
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

  const saveAdminPassword = async (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    if (!supabase || passwordSaving) return;
    setPasswordError('');
    if (newPassword.length < 8) {
      setPasswordError('كلمة المرور يجب أن تكون 8 أحرف على الأقل.');
      return;
    }
    if (newPassword !== confirmPassword) {
      setPasswordError('تأكيد كلمة المرور غير مطابق.');
      return;
    }
    setPasswordSaving(true);
    const { error } = await supabase.auth.updateUser({ password: newPassword });
    setPasswordSaving(false);
    if (error) {
      setPasswordError(error.message || 'تعذر تحديث كلمة المرور.');
      return;
    }
    setNewPassword('');
    setConfirmPassword('');
    await supabase.rpc('log_admin_event', {
      p_action: 'security',
      p_entity: 'admin',
      p_entity_id: user?.id || null,
      p_details: { event: 'password_changed' },
    });
    notify('تم تحديث كلمة مرور الإدارة.');
  };

  const orderSummary = summarizeOrders(orders);
  const totalRevenue = orderSummary.deliveredRevenue;
  const pending = orderSummary.pendingOrders;
  const completed = orderSummary.deliveredOrders;
  const hiddenReviewsCount = adminReviews.filter((r) => !r.is_visible).length;
  const pendingAlertsCount = stockAlerts.filter((a) => !a.sent).length;
  const lowStockCount = products.filter((p) => p.stock_quantity > 0 && p.stock_quantity <= 2).length;
  const reviewCounts: Record<string, number> = {
    all: adminReviews.length,
    visible: adminReviews.filter((r) => r.is_visible).length,
    hidden: adminReviews.filter((r) => !r.is_visible).length,
    no_reply: adminReviews.filter((r) => !String(r.admin_reply || '').trim()).length,
  };
  const reviewQueryClean = reviewQuery.trim().toLowerCase();
  const shownAdminReviews = adminReviews.filter((r) => {
    if (reviewFilter === 'visible' && !r.is_visible) return false;
    if (reviewFilter === 'hidden' && r.is_visible) return false;
    if (reviewFilter === 'no_reply' && String(r.admin_reply || '').trim()) return false;
    if (!reviewQueryClean) return true;
    return (
      String(r.product?.name || '').toLowerCase().includes(reviewQueryClean) ||
      String(r.comment || '').toLowerCase().includes(reviewQueryClean)
    );
  });
  const reviewFilterOptions = [
    { value: 'all', label: 'الكل' },
    { value: 'visible', label: 'ظاهرة' },
    { value: 'hidden', label: 'مخفية' },
    { value: 'no_reply', label: 'بدون رد' },
  ];
  const movementQueryClean = movementQuery.trim().toLowerCase();
  const shownMovements = movements.filter((m) => {
    if (!movementQueryClean) return true;
    return (
      String(m.product?.name || '').toLowerCase().includes(movementQueryClean) ||
      String(m.product?.sku || '').toLowerCase().includes(movementQueryClean) ||
      String(m.reason || '').toLowerCase().includes(movementQueryClean)
    );
  });
  const topCustomersReport = Object.values(
    orders
      .filter((o) => o.status !== 'cancelled' && o.status !== 'returned')
      .reduce<
        Record<
          string,
          {
            key: string;
            name: string;
            phone: string;
            orders: number;
            total: number;
            lastOrderAt: string;
          }
        >
      >((acc, o) => {
        const phone = String(o.phone || '').trim();
        const key = phone || String(o.customer_name || '').trim() || o.order_number || 'غير معروف';
        const created = String(o.created_at || '');
        const orderTotal = Number(o.total_iqd) || 0;
        const current = acc[key];
        if (!current) {
          acc[key] = {
            key,
            name: o.customer_name || 'عميلة',
            phone,
            orders: 1,
            total: orderTotal,
            lastOrderAt: created,
          };
          return acc;
        }
        current.orders += 1;
        current.total += orderTotal;
        if (
          !current.lastOrderAt ||
          new Date(created).getTime() > new Date(current.lastOrderAt).getTime()
        ) {
          current.lastOrderAt = created;
          if (o.customer_name) current.name = o.customer_name;
        }
        return acc;
      }, {}),
  ).sort(
    (a, b) =>
      b.total - a.total ||
      b.orders - a.orders ||
      (b.lastOrderAt || '').localeCompare(a.lastOrderAt || ''),
  );
  const nowMs = Date.now();
  const sevenDaysMs = 7 * 24 * 60 * 60 * 1000;
  const expiringCoupons = coupons
    .filter((coupon) => {
      if (!coupon.is_active || !coupon.expires_at) return false;
      const expires = new Date(coupon.expires_at).getTime();
      return Number.isFinite(expires) && expires >= nowMs && expires <= nowMs + sevenDaysMs;
    })
    .sort(
      (a, b) =>
        new Date(a.expires_at || 0).getTime() - new Date(b.expires_at || 0).getTime(),
    );
  const categorySalesReport = Object.values(
    orders
      .filter((o) => o.status === 'confirmed' || o.status === 'delivered')
      .flatMap((o) => o.order_items || [])
      .reduce<
        Record<string, { key: string; name: string; quantity: number; sales: number }>
      >((acc, it: any) => {
        const product = products.find((p) => p.id === it.product_id);
        const category = product
          ? product.category || categories.find((c) => c.id === product.category_id)
          : null;
        const key = category?.id || 'uncategorized';
        const name = category?.name || 'غير مصنف';
        const row = acc[key] || { key, name, quantity: 0, sales: 0 };
        row.quantity += Number(it.quantity) || 0;
        row.sales += Number(it.line_total_iqd) || 0;
        acc[key] = row;
        return acc;
      }, {}),
  ).sort((a, b) => b.sales - a.sales || b.quantity - a.quantity);
  const activityQueryClean = activityQuery.trim().toLowerCase();
  const shownActivityLogs = activityLogs.filter((log) => {
    if (activityEntity !== 'all' && log.entity !== activityEntity) return false;
    if (!activityQueryClean) return true;
    return (
      String(log.entity || '').toLowerCase().includes(activityQueryClean) ||
      String(log.action || '').toLowerCase().includes(activityQueryClean) ||
      String(log.entity_id || '').toLowerCase().includes(activityQueryClean) ||
      String(log.actor_email || '').toLowerCase().includes(activityQueryClean)
    );
  });
  const newUnseen = orders.filter(
    (o) =>
      o.status === 'new' &&
      (!lastSeen || new Date(o.created_at).getTime() > new Date(lastSeen).getTime()),
  ).length;
  const pendingReturnsUnseen = returnRequests.filter(
    (r) =>
      r.status === 'pending' &&
      (!lastReturnsSeen || new Date(r.created_at).getTime() > new Date(lastReturnsSeen).getTime()),
  ).length;
  const returnStatusCounts: Record<string, number> = {
    all: returnRequests.length,
    pending: returnRequests.filter((r) => r.status === 'pending').length,
    approved: returnRequests.filter((r) => r.status === 'approved').length,
    rejected: returnRequests.filter((r) => r.status === 'rejected').length,
  };
  const shownReturnRequests =
    returnFilter === 'all'
      ? returnRequests
      : returnRequests.filter((r) => r.status === returnFilter);
  const returnStatusOptions = [
    { value: 'all', label: 'الكل' },
    { value: 'pending', label: 'قيد المراجعة' },
    { value: 'approved', label: 'مقبول' },
    { value: 'rejected', label: 'مرفوض' },
  ];
  const govReport = Object.values(
    orders.reduce<Record<string, { governorate: string; confirmed: number; delivered: number; sales: number }>>(
      (acc, o) => {
        const key = o.governorate || 'غير محددة';
        const row = acc[key] || { governorate: key, confirmed: 0, delivered: 0, sales: 0 };
        if (o.status === 'confirmed') row.confirmed += 1;
        if (o.status === 'delivered') {
          row.delivered += 1;
          row.sales += Number(o.total_iqd);
        }
        acc[key] = row;
        return acc;
      },
      {},
    ),
  ).sort((a, b) => b.sales - a.sales || b.confirmed + b.delivered - (a.confirmed + a.delivered));
  const savedCarts = Object.values(
    savedCartRows.reduce<Record<string, SavedCart>>((acc, row) => {
      const catalogProduct = products.find((p) => p.id === row.product_id);
      const name = catalogProduct?.name || row.product?.name || 'قطعة';
      const price = Number(catalogProduct?.price_iqd ?? row.product?.price_iqd) || 0;
      const qty = Math.max(1, Math.floor(Number(row.qty) || 1));
      const profile = cartProfiles[row.user_id];
      const entry = acc[row.user_id] || {
        userId: row.user_id,
        name: profile?.name || 'عميلة',
        phone: profile?.phone || '',
        items: [],
        total: 0,
        updatedAt: row.updated_at || '',
      };
      entry.items.push({ name, qty });
      entry.total += price * qty;
      if (
        row.updated_at &&
        (!entry.updatedAt ||
          new Date(row.updated_at).getTime() > new Date(entry.updatedAt).getTime())
      ) {
        entry.updatedAt = row.updated_at;
      }
      acc[row.user_id] = entry;
      return acc;
    }, {}),
  ).sort((a, b) => new Date(b.updatedAt).getTime() - new Date(a.updatedAt).getTime());
  const readyCartWaLink = (cart: SavedCart) => {
    const digits = String(cart.phone || '').replace(/\D/g, '');
    const intl = digits.startsWith('964') ? digits : `964${digits.replace(/^0/, '')}`;
    const items = cart.items
      .map((item) => `• ${item.name} × ${formatCount(item.qty)}`)
      .join('\n');
    const text =
      `مرحباً ${cart.name}،\n` +
      `لاحظنا أن لديكِ قطعاً محفوظة في حقيبتك في AT SILVER:\n${items}\n\n` +
      `المجموع التقديري: ${formatIQD(cart.total)}\n` +
      `أكملي طلبك من هنا: ${window.location.origin}/`;
    return `https://wa.me/${intl}?text=${encodeURIComponent(text)}`;
  };
  const exportSavedCartsCsv = () => {
    const csvCell = (value: unknown) => `"${String(value ?? '').replace(/"/g, '""')}"`;
    const rows = [
      ['اسم العميلة', 'رقم الهاتف', 'القطع والكميات', 'المجموع التقديري', 'آخر تحديث'],
      ...savedCarts.map((cart) => [
        cart.name,
        cart.phone,
        cart.items.map((item) => `${item.name} × ${item.qty}`).join('، '),
        cart.total,
        cart.updatedAt ? new Date(cart.updatedAt).toLocaleString('ar-IQ') : '',
      ]),
    ];
    const csv = '\uFEFF' + rows.map((row) => row.map(csvCell).join(',')).join('\r\n');
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = `at-silver-saved-carts-${new Date().toISOString().slice(0, 10)}.csv`;
    document.body.appendChild(link);
    link.click();
    link.remove();
    URL.revokeObjectURL(url);
  };
  const exportGovCsv = () => {
    const csvCell = (value: unknown) => `"${String(value ?? '').replace(/"/g, '""')}"`;
    const rows = [
      ['المحافظة', 'طلبات مؤكدة', 'طلبات مكتملة', 'إجمالي المبيعات'],
      ...govReport.map((row) => [row.governorate, row.confirmed, row.delivered, row.sales]),
    ];
    const csv = '\uFEFF' + rows.map((row) => row.map(csvCell).join(',')).join('\r\n');
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = `at-silver-governorates-${new Date().toISOString().slice(0, 10)}.csv`;
    document.body.appendChild(link);
    link.click();
    link.remove();
    URL.revokeObjectURL(url);
  };
  const couponReport = coupons
    .map((coupon) => {
      const code = String(coupon.code || '').trim().toUpperCase();
      const usedOrders = orders.filter(
        (o) =>
          String(o.coupon_code || '').trim().toUpperCase() === code &&
          o.status !== 'cancelled' &&
          o.status !== 'returned',
      );
      return {
        id: coupon.id,
        code: coupon.code,
        orders: usedOrders.length,
        discounts: usedOrders.reduce((sum, o) => sum + (Number(o.discount_iqd) || 0), 0),
        sales: usedOrders.reduce((sum, o) => sum + (Number(o.total_iqd) || 0), 0),
        usedCount: Number(coupon.used_count) || 0,
        isActive: coupon.is_active,
      };
    })
    .sort(
      (a, b) =>
        b.usedCount - a.usedCount ||
        b.orders - a.orders ||
        b.sales - a.sales ||
        a.code.localeCompare(b.code),
    );
  const exportCouponReportCsv = () => {
    const csvCell = (value: unknown) => `"${String(value ?? '').replace(/"/g, '""')}"`;
    const rows = [
      [
        'الكود',
        'عدد الطلبات',
        'إجمالي الخصومات',
        'إجمالي المبيعات بعد الخصم',
        'عدد الاستخدامات المسجل',
        'الحالة',
      ],
      ...couponReport.map((row) => [
        row.code,
        row.orders,
        row.discounts,
        row.sales,
        row.usedCount,
        row.isActive ? 'مفعّل' : 'موقوف',
      ]),
    ];
    const csv = '\uFEFF' + rows.map((row) => row.map(csvCell).join(',')).join('\r\n');
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = `at-silver-coupons-${new Date().toISOString().slice(0, 10)}.csv`;
    document.body.appendChild(link);
    link.click();
    link.remove();
    URL.revokeObjectURL(url);
  };
  const exportMovementsCsv = () => {
    const csvCell = (value: unknown) => `"${String(value ?? '').replace(/"/g, '""')}"`;
    const rows = [
      ['التاريخ', 'المنتج', 'رمز SKU', 'التغيير', 'السبب'],
      ...shownMovements.map((m) => [
        new Date(m.created_at).toLocaleString('ar-IQ'),
        m.product?.name || '',
        m.product?.sku || '',
        Number(m.delta),
        m.reason || '',
      ]),
    ];
    const csv = '\uFEFF' + rows.map((row) => row.map(csvCell).join(',')).join('\r\n');
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = `at-silver-inventory-movements-${new Date().toISOString().slice(0, 10)}.csv`;
    document.body.appendChild(link);
    link.click();
    link.remove();
    URL.revokeObjectURL(url);
  };
  const exportReviewsCsv = () => {
    const csvCell = (value: unknown) => `"${String(value ?? '').replace(/"/g, '""')}"`;
    const rows = [
      ['المنتج', 'النجوم', 'التعليق', 'رد المتجر', 'الظهور', 'التاريخ'],
      ...shownAdminReviews.map((review) => [
        review.product?.name || '',
        Number(review.rating),
        review.comment || '',
        review.admin_reply || '',
        review.is_visible ? 'ظاهرة' : 'مخفية',
        new Date(review.created_at).toLocaleDateString('ar-IQ'),
      ]),
    ];
    const csv = '\uFEFF' + rows.map((row) => row.map(csvCell).join(',')).join('\r\n');
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = `at-silver-reviews-${new Date().toISOString().slice(0, 10)}.csv`;
    document.body.appendChild(link);
    link.click();
    link.remove();
    URL.revokeObjectURL(url);
  };
  const exportTopCustomersCsv = () => {
    const csvCell = (value: unknown) => `"${String(value ?? '').replace(/"/g, '""')}"`;
    const rows = [
      ['العميلة', 'رقم الهاتف', 'عدد الطلبات', 'إجمالي المشتريات', 'آخر طلب'],
      ...topCustomersReport.map((row) => [
        row.name,
        row.phone,
        row.orders,
        row.total,
        row.lastOrderAt ? new Date(row.lastOrderAt).toLocaleDateString('ar-IQ') : '',
      ]),
    ];
    const csv = '\uFEFF' + rows.map((row) => row.map(csvCell).join(',')).join('\r\n');
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = `at-silver-top-customers-${new Date().toISOString().slice(0, 10)}.csv`;
    document.body.appendChild(link);
    link.click();
    link.remove();
    URL.revokeObjectURL(url);
  };
  const topProductsReport = Object.values(
    orders
      .filter((o) => o.status === 'confirmed' || o.status === 'delivered')
      .flatMap((o) => o.order_items || [])
      .reduce<
        Record<
          string,
          { product_id: string; name: string; sku: string; quantity: number; sales: number }
        >
      >((acc, it: any) => {
        const product = products.find((p) => p.id === it.product_id);
        const key = it.product_id || it.sku || it.product_name || 'غير معروف';
        const row = acc[key] || {
          product_id: it.product_id || '',
          name: product?.name || it.product_name || it.products?.name || 'منتج',
          sku: it.sku || product?.sku || '',
          quantity: 0,
          sales: 0,
        };
        row.quantity += Number(it.quantity) || 0;
        row.sales += Number(it.line_total_iqd) || 0;
        acc[key] = row;
        return acc;
      }, {}),
  ).sort((a, b) => b.quantity - a.quantity || b.sales - a.sales);
  const exportTopProductsCsv = () => {
    const csvCell = (value: unknown) => `"${String(value ?? '').replace(/"/g, '""')}"`;
    const rows = [
      ['المنتج', 'رمز SKU', 'الكمية المبيعة', 'إجمالي المبيعات'],
      ...topProductsReport.map((row) => [row.name, row.sku, row.quantity, row.sales]),
    ];
    const csv = '\uFEFF' + rows.map((row) => row.map(csvCell).join(',')).join('\r\n');
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = `at-silver-top-products-${new Date().toISOString().slice(0, 10)}.csv`;
    document.body.appendChild(link);
    link.click();
    link.remove();
    URL.revokeObjectURL(url);
  };
  const exportCategorySalesCsv = () => {
    const csvCell = (value: unknown) => `"${String(value ?? '').replace(/"/g, '""')}"`;
    const rows = [
      ['التصنيف', 'عدد القطع المبيعة', 'إجمالي المبيعات'],
      ...categorySalesReport.map((row) => [row.name, row.quantity, row.sales]),
    ];
    const csv = '\uFEFF' + rows.map((row) => row.map(csvCell).join(',')).join('\r\n');
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = `at-silver-category-sales-${new Date().toISOString().slice(0, 10)}.csv`;
    document.body.appendChild(link);
    link.click();
    link.remove();
    URL.revokeObjectURL(url);
  };
  const exportActivityCsv = () => {
    const csvCell = (value: unknown) => `"${String(value ?? '').replace(/"/g, '""')}"`;
    const rows = [
      ['التاريخ', 'المستخدم', 'العملية', 'الكيان', 'المعرّف', 'التفاصيل'],
      ...shownActivityLogs.map((log) => {
        const changed = log.new_values
          ? Object.keys(log.new_values).filter(
              (k) =>
                !log.old_values ||
                JSON.stringify(log.old_values[k]) !== JSON.stringify(log.new_values[k]),
            )
          : [];
        return [
          new Date(log.created_at).toLocaleString('ar-IQ'),
          log.actor_email || '',
          log.action || '',
          log.entity || '',
          log.entity_id || '',
          changed.join(', '),
        ];
      }),
    ];
    const csv = '\uFEFF' + rows.map((row) => row.map(csvCell).join(',')).join('\r\n');
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = `at-silver-activity-${new Date().toISOString().slice(0, 10)}.csv`;
    document.body.appendChild(link);
    link.click();
    link.remove();
    URL.revokeObjectURL(url);
  };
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
  const productFilterCategories = Array.from(
    new Map(
      products
        .filter((p) => Boolean(p.category_id))
        .map(
          (p) =>
            [
              p.category_id,
              p.category?.name || categories.find((c) => c.id === p.category_id)?.name || p.category_id,
            ] as const,
        ),
    ),
  )
    .map(([id, name]) => ({ id, name }))
    .sort((a, b) => a.name.localeCompare(b.name, 'ar'));
  const productQueryClean = productQuery.trim().toLowerCase();
  const shownProducts = (lowStockOnly ? lowStockProducts : products).filter(
    (p) =>
      (productCategoryFilter === 'all' || p.category_id === productCategoryFilter) &&
      (!productQueryClean ||
        p.name.toLowerCase().includes(productQueryClean) ||
        p.sku.toLowerCase().includes(productQueryClean) ||
        (p.category?.name || categories.find((c) => c.id === p.category_id)?.name || '')
          .toLowerCase()
          .includes(productQueryClean)),
  );
  const exportProductsCsv = () => {
    const csvCell = (value: unknown) => `"${String(value ?? '').replace(/"/g, '""')}"`;
    const rows = [
      ['الاسم', 'رمز SKU', 'التصنيف', 'السعر', 'سعر المقارنة', 'المخزون', 'الوزن', 'المقاس', 'منشور', 'مميز', 'جديد'],
      ...shownProducts.map((p) => [
        p.name,
        p.sku,
        p.category?.name || categories.find((c) => c.id === p.category_id)?.name || p.category_id,
        p.price_iqd,
        p.compare_at_iqd ?? '',
        p.stock_quantity,
        p.weight_g ?? '',
        p.size ?? '',
        p.is_active === false ? 'لا' : 'نعم',
        p.is_featured ? 'نعم' : 'لا',
        p.is_new ? 'نعم' : 'لا',
      ]),
    ];
    const csv = '\uFEFF' + rows.map((row) => row.map(csvCell).join(',')).join('\r\n');
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = `at-silver-products-${new Date().toISOString().slice(0, 10)}.csv`;
    document.body.appendChild(link);
    link.click();
    link.remove();
    URL.revokeObjectURL(url);
  };
  const allShownSelected =
    shownProducts.length > 0 && shownProducts.every((p) => selectedProducts.includes(p.id));
  const toggleProductSelection = (id: string) =>
    setSelectedProducts((list) =>
      list.includes(id) ? list.filter((x) => x !== id) : [...list, id],
    );
  const toggleSelectAllShown = () =>
    setSelectedProducts((list) => {
      if (allShownSelected) {
        return list.filter((id) => !shownProducts.some((p) => p.id === id));
      }
      return Array.from(new Set([...list, ...shownProducts.map((p) => p.id)]));
    });
  const applyBulkUpdate = async (patch: Partial<Product>, confirmText: string) => {
    if (!supabase || bulkBusy) return;
    const visibleIds = new Set(shownProducts.map((p) => p.id));
    const ids = selectedProducts.filter((id) => visibleIds.has(id));
    if (!ids.length) {
      notify('اختاري منتجاً واحداً على الأقل.', 'error');
      return;
    }
    if (!window.confirm(confirmText.replace('{n}', formatCount(ids.length)))) return;
    setBulkBusy(true);
    const { error } = await supabase.from('products').update(patch).in('id', ids);
    setBulkBusy(false);
    if (error) {
      notify('تعذر تنفيذ الإجراء على المنتجات المحددة.', 'error');
      return;
    }
    setProducts((list) => list.map((p) => (ids.includes(p.id) ? { ...p, ...patch } : p)));
    setSelectedProducts([]);
    notify('تم تحديث المنتجات المحددة.');
  };
  const couponValueLabel = (coupon: Coupon) =>
    coupon.discount_type === 'percent'
      ? `${new Intl.NumberFormat('ar-IQ', { maximumFractionDigits: 2 }).format(Number(coupon.discount_value))}%`
      : formatIQD(Number(coupon.discount_value));

  if (checking) return <div className="admin-loading" role="status">جارٍ التحقق من الجلسة...</div>;

  if (!user || !adminRole)
    return (
      <div className="admin-login-shell">
        <div className="admin-login">
          <button className="back-store" onClick={onBack}><ArrowRight size={17} /> العودة إلى المتجر</button>
          <div className="admin-login-theme">
            <ThemeToggle theme={theme} onToggle={onToggleTheme} />
          </div>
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
    tab === 'overview'
      ? 'نظرة عامة'
      : tab === 'products'
        ? 'المنتجات'
        : tab === 'categories'
          ? 'التصنيفات'
        : tab === 'orders'
          ? 'الطلبات'
          : tab === 'customers'
            ? 'العملاء'
            : tab === 'inventory'
              ? 'المخزون'
            : tab === 'coupons'
              ? 'أكواد الخصم'
              : tab === 'reports'
                ? 'التقارير'
                : tab === 'security'
                  ? 'الأمان'
                  : tab === 'activity'
                    ? 'سجل النشاط'
                  : 'الإعدادات';
  const activeOrderValue = orderSummary.activeOrderValue;
  const totalDiscounts = orderSummary.totalDiscounts;
  const totalDeliveryCollected = orderSummary.totalDeliveryCollected;
  const customerRows = customers.filter((c) => {
    const q = customerQuery.trim().toLowerCase();
    if (!q) return true;
    return (
      String(c.full_name || '').toLowerCase().includes(q) ||
      String(c.phone || '').toLowerCase().includes(q)
    );
  });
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
            className={tab === 'categories' ? 'is-active' : ''}
            aria-current={tab === 'categories' ? 'page' : undefined}
            aria-label="التصنيفات"
            onClick={() => setTab('categories')}
          >
            <SlidersHorizontal size={18} /><span>التصنيفات</span>
          </button>
          <button
            className={tab === 'orders' ? 'is-active' : ''}
            aria-current={tab === 'orders' ? 'page' : undefined}
            aria-label="الطلبات"
            onClick={() => setTab('orders')}
          >
            <ShoppingBag size={18} /><span>الطلبات</span>
            {newUnseen > 0 && <b>{formatCount(newUnseen)}</b>}
            {pendingReturnsUnseen > 0 && (
              <b className="admin-return-badge" title="طلبات استرجاع قيد المراجعة">
                {formatCount(pendingReturnsUnseen)}
              </b>
            )}
          </button>
          <button
            className={tab === 'inventory' ? 'is-active' : ''}
            aria-current={tab === 'inventory' ? 'page' : undefined}
            aria-label="المخزون"
            onClick={() => setTab('inventory')}
          >
            <Package size={18} /><span>المخزون</span>
          </button>
          <button
            className={tab === 'customers' ? 'is-active' : ''}
            aria-current={tab === 'customers' ? 'page' : undefined}
            aria-label="العملاء"
            onClick={() => setTab('customers')}
          >
            <Heart size={18} /><span>العملاء</span>
          </button>
          <button
            className={tab === 'coupons' ? 'is-active' : ''}
            aria-current={tab === 'coupons' ? 'page' : undefined}
            aria-label="أكواد الخصم"
            onClick={() => setTab('coupons')}
          >
            <Ticket size={18} /><span>أكواد الخصم</span>
          </button>
          <button
            className={tab === 'reports' ? 'is-active' : ''}
            aria-current={tab === 'reports' ? 'page' : undefined}
            aria-label="التقارير"
            onClick={() => setTab('reports')}
          >
            <LayoutDashboard size={18} /><span>التقارير</span>
          </button>
          <button
            className={tab === 'security' ? 'is-active' : ''}
            aria-current={tab === 'security' ? 'page' : undefined}
            aria-label="الأمان"
            onClick={() => setTab('security')}
          >
            <ShieldCheck size={18} /><span>الأمان</span>
          </button>
          <button
            className={tab === 'activity' ? 'is-active' : ''}
            aria-current={tab === 'activity' ? 'page' : undefined}
            aria-label="سجل النشاط"
            onClick={() => setTab('activity')}
          >
            <RotateCcw size={18} /><span>سجل النشاط</span>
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
          <div className="admin-top-actions">
            <ThemeToggle theme={theme} onToggle={onToggleTheme} />
            <span className="admin-account"><ShieldCheck size={16} /> مدير موثق</span>
          </div>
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
            <section className="admin-panel" id="admin-tasks-panel">
              <div className="admin-panel-head">
                <div>
                  <h2>متابعة المهام</h2>
                  <p>ما يحتاج انتباهك في المتجر الآن، بروابط سريعة لكل قسم.</p>
                </div>
              </div>
              <div className="admin-task-list">
                <div className="admin-task-row">
                  <span>تقييمات مخفية بانتظار مراجعتك</span>
                  <b>{formatCount(hiddenReviewsCount)}</b>
                  <button
                    type="button"
                    className="order-view"
                    onClick={() =>
                      document.getElementById('admin-reviews-panel')?.scrollIntoView({ behavior: 'smooth' })
                    }
                  >
                    فتح القائمة
                  </button>
                </div>
                <div className="admin-task-row">
                  <span>طلبات إشعار عند التوفر غير المرسلة</span>
                  <b>{formatCount(pendingAlertsCount)}</b>
                  <button
                    type="button"
                    className="order-view"
                    onClick={() =>
                      document.getElementById('admin-alerts-panel')?.scrollIntoView({ behavior: 'smooth' })
                    }
                  >
                    فتح القائمة
                  </button>
                </div>
                <div className="admin-task-row">
                  <span>قطع بمخزون منخفض (1 أو 2)</span>
                  <b>{formatCount(lowStockCount)}</b>
                  <button
                    type="button"
                    className="order-view"
                    onClick={() => {
                      setLowStockOnly(true);
                      setTab('products');
                    }}
                  >
                    فتح المنتجات
                  </button>
                </div>
              </div>
            </section>
            <section className="admin-panel" id="admin-expiring-coupons">
              <div className="admin-panel-head">
                <div>
                  <h2>كوبونات قاربت على الانتهاء</h2>
                  <p>أكواد الخصم المفعّلة التي ينتهي تاريخها خلال الأيام السبعة القادمة.</p>
                </div>
                <button type="button" className="button outline" onClick={() => setTab('coupons')}>
                  فتح الكوبونات
                </button>
              </div>
              {expiringCoupons.length ? (
                <div className="admin-task-list">
                  {expiringCoupons.map((coupon) => (
                    <div className="admin-task-row" key={coupon.id}>
                      <b dir="ltr">{coupon.code}</b>
                      <span>ينتهي: {new Date(coupon.expires_at || '').toLocaleString('ar-IQ')}</span>
                      <span>الاستخدامات: {formatCount(Number(coupon.used_count))}</span>
                    </div>
                  ))}
                </div>
              ) : (
                <p className="admin-empty">لا توجد كوبونات قريبة الانتهاء خلال الأيام السبعة القادمة.</p>
              )}
            </section>
            <section className="admin-panel" id="admin-carts-panel">
              <div className="admin-panel-head">
                <div>
                  <h2>سلات التسوق المحفوظة</h2>
                  <p>سلات حسابات العميلات المحفوظة حالياً مع إمكانية مراسلتهن عبر واتساب.</p>
                </div>
                {savedCarts.length > 0 && (
                  <button type="button" className="button outline" onClick={exportSavedCartsCsv}>
                    تصدير السلات
                  </button>
                )}
              </div>
              {savedCarts.length ? (
                <div className="saved-carts-list">
                  {savedCarts.map((cart) => (
                    <div key={cart.userId} className="saved-cart-row">
                      <div className="saved-cart-main">
                        <b>{cart.name}</b>
                        <span dir="ltr">{cart.phone || 'بدون رقم هاتف'}</span>
                        <small>
                          آخر تحديث: {new Date(cart.updatedAt).toLocaleString('ar-IQ')}
                        </small>
                      </div>
                      <div className="saved-cart-items">
                        {cart.items.map((item, index) => (
                          <span key={`${item.name}-${index}`}>
                            {item.name} × {formatCount(item.qty)}
                          </span>
                        ))}
                      </div>
                      <div className="saved-cart-total">
                        <small>المجموع التقديري</small>
                        <b>{formatIQD(cart.total)}</b>
                      </div>
                      {cart.phone ? (
                        <a
                          className="button outline"
                          href={readyCartWaLink(cart)}
                          target="_blank"
                          rel="noreferrer"
                        >
                          <MessageCircle size={16} /> مراسلة واتساب
                        </a>
                      ) : (
                        <span className="saved-cart-nophone">لا يوجد رقم</span>
                      )}
                    </div>
                  ))}
                </div>
              ) : (
                <p className="admin-empty">لا توجد سلات محفوظة حالياً.</p>
              )}
            </section>
            <section className="admin-panel">
              <div className="admin-panel-head">
                <div>
                  <h2>المبيعات حسب المحافظة</h2>
                  <p>عدد الطلبات المؤكدة والمكتملة وإجمالي المبيعات لكل محافظة، مرتبةً حسب الإجمالي.</p>
                </div>
                {govReport.length > 0 && (
                  <button type="button" className="button outline" onClick={exportGovCsv}>
                    تصدير التقرير
                  </button>
                )}
              </div>
              {govReport.length ? (
                <div className="table-scroll">
                  <table className="orders-table gov-report">
                    <thead>
                      <tr>
                        <th>المحافظة</th>
                        <th>طلبات مؤكدة</th>
                        <th>طلبات مكتملة</th>
                        <th>إجمالي المبيعات</th>
                      </tr>
                    </thead>
                    <tbody>
                      {govReport.map((row) => (
                        <tr key={row.governorate}>
                          <td>{row.governorate}</td>
                          <td>{formatCount(row.confirmed)}</td>
                          <td>{formatCount(row.delivered)}</td>
                          <td><b>{formatIQD(row.sales)}</b></td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              ) : (
                <p className="admin-empty">يظهر تقرير المحافظات بعد تسجيل الطلبات.</p>
              )}
            </section>
            <section className="admin-panel">
              <div className="admin-panel-head">
                <div>
                  <h2>المنتجات الأكثر مبيعاً</h2>
                  <p>الكميات والمبيعات من الطلبات المؤكدة والمكتملة، مرتبةً حسب الكمية المبيعة.</p>
                </div>
                {topProductsReport.length > 0 && (
                  <button type="button" className="button outline" onClick={exportTopProductsCsv}>
                    تصدير التقرير
                  </button>
                )}
              </div>
              {topProductsReport.length ? (
                <div className="table-scroll">
                  <table className="orders-table gov-report">
                    <thead>
                      <tr>
                        <th>المنتج</th>
                        <th>رمز SKU</th>
                        <th>الكمية المبيعة</th>
                        <th>إجمالي المبيعات</th>
                      </tr>
                    </thead>
                    <tbody>
                      {topProductsReport.map((row) => (
                        <tr key={row.product_id || `${row.sku}-${row.name}`}>
                          <td>{row.name}</td>
                          <td dir="ltr">{row.sku || '—'}</td>
                          <td>{formatCount(row.quantity)}</td>
                          <td><b>{formatIQD(row.sales)}</b></td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              ) : (
                <p className="admin-empty">يظهر التقرير بعد تأكيد الطلبات أو اكتمالها.</p>
              )}
            </section>
            <section className="admin-panel">
              <div className="admin-panel-head">
                <div><h2>أحدث الطلبات</h2><p>آخر الطلبات المسجلة.</p></div>
                <button onClick={() => setTab('orders')}>كل الطلبات <ArrowLeft size={16} /></button>
              </div>
              <OrderTable orders={orders.slice(0, 5)} onStatus={updateStatus} onOrderUpdated={updateOrderNote} storeSettings={settings} />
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
            <section className="admin-panel" id="admin-alerts-panel">
              <div className="admin-panel-head">
                <div>
                  <h2>طلبات الإشعار عند التوفر</h2>
                  <p>أرقام العميلات اللواتي طلبن إشعاراً عند توفر القطع النافدة.</p>
                </div>
              </div>
              {stockAlerts.length ? (
                <div className="stock-alert-list">
                  {stockAlerts.map((alert) => (
                    <div key={alert.id} className="stock-alert-row">
                      <div>
                        <b>{alert.product?.name || 'قطعة'}</b>
                        <span dir="ltr">{alert.phone}</span>
                      </div>
                      <span>{new Date(alert.created_at).toLocaleDateString('ar-IQ')}</span>
                      {alert.phone && (
                        <a
                          className="order-view"
                          href={stockAlertWaLink(alert)}
                          target="_blank"
                          rel="noreferrer"
                        >
                          <MessageCircle size={15} /> مراسلة واتساب
                        </a>
                      )}
                      {alert.sent ? (
                        <span className="stock-alert-sent">تم الإرسال</span>
                      ) : (
                        <button
                          type="button"
                          className="order-view"
                          onClick={() => markStockAlertSent(alert.id)}
                        >
                          علّميها كمرسلة
                        </button>
                      )}
                    </div>
                  ))}
                </div>
              ) : (
                <p className="admin-empty">لا توجد طلبات إشعار حالياً.</p>
              )}
            </section>
            <section className="admin-panel" id="admin-reviews-panel">
              <div className="admin-panel-head">
                <div>
                  <h2>تقييمات القطع</h2>
                  <p>مراجعات العميلة بعد الاستلام، وتحكمي بإظهار أو إخفاء كل مراجعة.</p>
                </div>
                {shownAdminReviews.length > 0 && (
                  <button type="button" className="button outline" onClick={exportReviewsCsv}>
                    تصدير الآراء
                  </button>
                )}
              </div>
              {adminReviews.length ? (
                <>
                  <div className="admin-review-tools">
                    <input
                      type="search"
                      value={reviewQuery}
                      onChange={(e) => setReviewQuery(e.target.value)}
                      placeholder="ابحثي باسم القطعة أو نص التقييم"
                      aria-label="البحث في التقييمات"
                    />
                    <div
                      className="account-order-filters returns-filters"
                      role="group"
                      aria-label="تصفية التقييمات حسب الحالة"
                    >
                      {reviewFilterOptions.map((option) => (
                        <button
                          key={option.value}
                          type="button"
                          className={reviewFilter === option.value ? 'is-active' : ''}
                          aria-pressed={reviewFilter === option.value}
                          onClick={() => setReviewFilter(option.value)}
                        >
                          {option.label} ({formatCount(reviewCounts[option.value] || 0)})
                        </button>
                      ))}
                    </div>
                  </div>
                  {shownAdminReviews.length ? (
                    <div className="admin-review-list">
                  {shownAdminReviews.map((review) => (
                    <div key={review.id} className="admin-review-row">
                      <div className="admin-review-main">
                        <b>{review.product?.name || 'قطعة'}</b>
                        <span className="review-stars-inline" aria-label={`${review.rating} من 5`}>
                          {'★'.repeat(Number(review.rating))}
                          {'☆'.repeat(5 - Number(review.rating))}
                        </span>
                      </div>
                      {review.comment ? <p>{review.comment}</p> : null}
                      <small>
                        طلب <span dir="ltr">{review.order_number}</span> ·{' '}
                        {new Date(review.created_at).toLocaleDateString('ar-IQ')}
                      </small>
                      <div className="admin-review-actions">
                        {review.is_visible ? null : <span className="admin-review-hidden">مخفية</span>}
                        <button
                          type="button"
                          className="order-view"
                          onClick={() => toggleReviewVisibility(review)}
                        >
                          {review.is_visible ? 'إخفاء' : 'إظهار'}
                        </button>
                      </div>
                      <div className="admin-review-reply">
                        <label>
                          رد المتجر
                          <textarea
                            rows={2}
                            maxLength={500}
                            placeholder="اكتبي رداً يظهر تحت التقييم في نافذة المنتج"
                            value={replyDrafts[review.id] ?? review.admin_reply ?? ''}
                            onChange={(e) =>
                              setReplyDrafts((drafts) => ({ ...drafts, [review.id]: e.target.value }))
                            }
                          />
                        </label>
                        <small>يظهر الرد للعميلات تحت التقييم ما دام التقييم ظاهراً.</small>
                        <div className="admin-review-reply-actions">
                          <button
                            type="button"
                            className="order-view"
                            disabled={replySaving === review.id}
                            onClick={() => saveReviewReply(review)}
                          >
                            {replySaving === review.id ? 'جارٍ الحفظ...' : 'حفظ الرد'}
                          </button>
                          {review.admin_reply ? (
                            <button
                              type="button"
                              className="order-view"
                              disabled={replySaving === review.id}
                              onClick={() => saveReviewReply(review, true)}
                            >
                              مسح الرد
                            </button>
                          ) : null}
                        </div>
                      </div>
                    </div>
                  ))}
                    </div>
                  ) : (
                    <p className="admin-empty">لا توجد تقييمات مطابقة.</p>
                  )}
                </>
              ) : (
                <p className="admin-empty">تظهر تقييمات العميلة هنا بعد حفظها.</p>
              )}
            </section>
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
                <button type="button" className="button outline" onClick={exportProductsCsv}>
                  تصدير المنتجات
                </button>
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
              <div className="admin-products-tools admin-products-filter">
                <input
                  type="search"
                  aria-label="البحث في المنتجات"
                  placeholder="ابحث بالاسم أو رمز SKU"
                  value={productQuery}
                  onChange={(e) => setProductQuery(e.target.value)}
                />
                <select
                  aria-label="تصفية المنتجات حسب التصنيف"
                  value={productCategoryFilter}
                  onChange={(e) => setProductCategoryFilter(e.target.value)}
                >
                  <option value="all">كل التصنيفات</option>
                  {productFilterCategories.map((category) => (
                    <option key={category.id} value={category.id}>
                      {category.name}
                    </option>
                  ))}
                </select>
                <button
                  type="button"
                  className="order-view order-gov-clear"
                  onClick={() => setProductCategoryFilter('all')}
                  disabled={productCategoryFilter === 'all'}
                >
                  مسح الفلتر
                </button>
              </div>
              <div className="admin-bulk-bar" role="region" aria-label="إجراءات جماعية على المنتجات">
                <label className="admin-bulk-select-all">
                  <input
                    type="checkbox"
                    checked={allShownSelected}
                    onChange={toggleSelectAllShown}
                    disabled={!shownProducts.length}
                  />
                  <span>تحديد الكل</span>
                </label>
                {selectedProducts.length > 0 && (
                  <>
                    <span className="admin-bulk-count" aria-live="polite">
                      تم تحديد {formatCount(selectedProducts.length)}
                    </span>
                    <div className="admin-bulk-actions">
                      <button
                        type="button"
                        className="order-view"
                        disabled={bulkBusy}
                        onClick={() => void applyBulkUpdate({ is_active: true }, 'نشر {n} منتجاً؟')}
                      >
                        نشر
                      </button>
                      <button
                        type="button"
                        className="order-view"
                        disabled={bulkBusy}
                        onClick={() => void applyBulkUpdate({ is_active: false }, 'إخفاء {n} منتجاً؟')}
                      >
                        إخفاء
                      </button>
                      <button
                        type="button"
                        className="order-view"
                        disabled={bulkBusy}
                        onClick={() => void applyBulkUpdate({ is_featured: true }, 'تمييز {n} منتجاً؟')}
                      >
                        تمييز
                      </button>
                      <button
                        type="button"
                        className="order-view"
                        disabled={bulkBusy}
                        onClick={() => void applyBulkUpdate({ is_featured: false }, 'إلغاء تمييز {n} منتجاً؟')}
                      >
                        إلغاء التمييز
                      </button>
                      <select
                        aria-label="تغيير تصنيف المنتجات المحددة"
                        value=""
                        disabled={bulkBusy}
                        onChange={(e) => {
                          const value = e.target.value;
                          if (!value) return;
                          void applyBulkUpdate({ category_id: value }, 'تغيير تصنيف {n} منتجاً؟');
                        }}
                      >
                        <option value="">تغيير التصنيف…</option>
                        {adminCategories.map((c: any) => (
                          <option key={c.id} value={c.id}>{c.name}</option>
                        ))}
                      </select>
                      <button
                        type="button"
                        className="order-view"
                        onClick={() => setSelectedProducts([])}
                      >
                        إلغاء التحديد
                      </button>
                    </div>
                  </>
                )}
              </div>
              {shownProducts.length ? (
                <div className="admin-product-list">
                  {shownProducts.map((p) => (
                    <div
                      key={p.id}
                      className={`admin-product-row ${selectedProducts.includes(p.id) ? 'is-selected' : ''}`}
                    >
                      <input
                        type="checkbox"
                        className="admin-select-box"
                        aria-label={`تحديد ${p.name}`}
                        checked={selectedProducts.includes(p.id)}
                        onChange={() => toggleProductSelection(p.id)}
                      />
                      <img src={imageUrl(p)} alt="" width={900} height={1200} />
                      <div>
                        <b>{p.name}</b>
                        <span>{p.sku}</span>
                        {p.stock_quantity > 0 && p.stock_quantity <= 2 && (
                          <span className="low-stock-badge">مخزون منخفض</span>
                        )}
                        <PriceQuickEdit
                          product={p}
                          notify={notify}
                          onUpdated={(updated) =>
                            setProducts((list) =>
                              list.map((item) => (item.id === updated.id ? updated : item)),
                            )
                          }
                        />
                        <StockQuickEdit
                          product={p}
                          notify={notify}
                          onUpdated={(updated) =>
                            setProducts((list) =>
                              list.map((item) => (item.id === updated.id ? updated : item)),
                            )
                          }
                        />
                      </div>
                      <button aria-label={`تعديل ${p.name}`} onClick={() => setEditing(p)}>تعديل</button>
                      <button className="delete-btn" aria-label={`حذف ${p.name}`} onClick={() => deleteProduct(p)}>
                        <Trash2 size={17} />
                      </button>
                    </div>
                  ))}
                </div>
              ) : (
                <p className="admin-empty">
                  {productQueryClean || productCategoryFilter !== 'all'
                    ? 'لا توجد منتجات مطابقة.'
                    : lowStockOnly
                      ? 'لا توجد قطع بمخزون منخفض حالياً.'
                      : 'لا توجد منتجات.'}
                </p>
              )}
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
              <OrderTable orders={orders} onStatus={updateStatus} onOrderUpdated={updateOrderNote} storeSettings={settings} />
            </div>
            <div className="admin-panel admin-returns-panel">
              <div className="admin-panel-head">
                <h2>طلبات الاسترجاع</h2>
                <p>طلبات الاسترجاع والاستبدال المرسلة من حسابات العميلات.</p>
              </div>
              {returnRequests.length ? (
                <>
                  <div
                    className="account-order-filters returns-filters"
                    role="group"
                    aria-label="تصفية طلبات الاسترجاع حسب الحالة"
                  >
                    {returnStatusOptions.map((option) => (
                      <button
                        key={option.value}
                        type="button"
                        className={returnFilter === option.value ? 'is-active' : ''}
                        aria-pressed={returnFilter === option.value}
                        onClick={() => setReturnFilter(option.value)}
                      >
                        {option.label} ({formatCount(returnStatusCounts[option.value] || 0)})
                      </button>
                    ))}
                  </div>
                  {shownReturnRequests.length ? (
                    <div className="returns-list">
                  {shownReturnRequests.map((r) => {
                    const linkedOrder = orders.find(
                      (o: any) => o.id === r.order_id || o.order_number === r.order_number,
                    );
                    const itemsText = (Array.isArray(r.items) ? r.items : [])
                      .map((it: any) => `${it.product_name} × ${formatCount(Number(it.quantity) || 1)}`)
                      .join('، ');
                    return (
                      <article key={r.id} className={`return-request-card is-${r.status}`}>
                        <div className="return-request-main">
                          <div>
                            <b dir="ltr">{r.order_number}</b>
                            <small>
                              {linkedOrder?.customer_name || '—'}
                              {linkedOrder?.phone ? ` — ${linkedOrder.phone}` : ''} ·{' '}
                              {new Date(r.created_at).toLocaleDateString('ar-IQ')}
                            </small>
                          </div>
                          <span className="return-request-type">
                            {r.request_type === 'exchange' ? 'استبدال' : 'استرجاع'}
                          </span>
                          <span className={`account-status return-status is-${r.status}`}>
                            {RETURN_REQUEST_STATUS[r.status] || r.status}
                          </span>
                        </div>
                        <p className="return-request-items">القطع: {itemsText || '—'}</p>
                        {r.reason ? (
                          <p className="return-request-reason">السبب: {r.reason}</p>
                        ) : null}
                        <div className="return-request-actions">
                          <button
                            type="button"
                            className="order-view"
                            disabled={returnBusy === r.id || r.status === 'approved'}
                            onClick={() => void updateReturnStatus(r.id, 'approved')}
                          >
                            قبول
                          </button>
                          <button
                            type="button"
                            className="order-view"
                            disabled={returnBusy === r.id || r.status === 'rejected'}
                            onClick={() => void updateReturnStatus(r.id, 'rejected')}
                          >
                            رفض
                          </button>
                          {r.status !== 'pending' && (
                            <button
                              type="button"
                              className="order-view"
                              disabled={returnBusy === r.id}
                              onClick={() => void updateReturnStatus(r.id, 'pending')}
                            >
                              إعادة لقيد المراجعة
                            </button>
                          )}
                          {linkedOrder && (
                            <button
                              type="button"
                              className="order-view"
                              onClick={() => setCustomerDetailOrder(linkedOrder)}
                            >
                              عرض الطلب
                            </button>
                          )}
                          {linkedOrder?.phone &&
                            (r.status === 'approved' || r.status === 'rejected') && (
                              <a
                                className="order-view"
                                href={returnDecisionWaLink(r, linkedOrder)}
                                target="_blank"
                                rel="noreferrer"
                              >
                                إبلاغ العميلة عبر واتساب
                              </a>
                            )}
                        </div>
                      </article>
                    );
                  })}
                    </div>
                  ) : (
                    <p className="admin-empty">لا توجد طلبات استرجاع في هذه الحالة.</p>
                  )}
                </>
              ) : (
                <p className="admin-empty">لا توجد طلبات استرجاع حتى الآن.</p>
              )}
            </div>
          </>
        )}

        {tab === 'coupons' && (
          <>
            <div className="admin-page-head">
              <div>
                <h1>أكواد الخصم</h1>
                <p>إنشاء أكواد الخصم وإيقافها وحذفها ومتابعة استخدامها.</p>
              </div>
            </div>
            <form
              key={editingCoupon?.id || 'new-coupon'}
              className="admin-panel settings-form coupon-admin-form"
              onSubmit={createCoupon}
            >
              <div className="admin-panel-head">
                <div>
                  <h2>{editingCoupon ? 'تعديل كود خصم' : 'إنشاء كود خصم'}</h2>
                  <p>حددي قيمة الخصم ومدته والحد الأدنى للطلب عند الحاجة.</p>
                </div>
                {editingCoupon && (
                  <button type="button" className="order-view" onClick={() => setEditingCoupon(null)}>
                    إلغاء التعديل
                  </button>
                )}
              </div>
              <div className="form-row">
                <label>الكود<input name="code" required minLength={2} maxLength={40} placeholder="WELCOME10" dir="ltr" defaultValue={editingCoupon?.code || ''} /></label>
                <label>
                  نوع الخصم
                  <select name="discount_type" defaultValue={editingCoupon?.discount_type || 'percent'}>
                    <option value="percent">نسبة مئوية</option>
                    <option value="amount">مبلغ ثابت</option>
                  </select>
                </label>
              </div>
              <div className="form-row">
                <label>القيمة<input name="discount_value" type="number" min="0.01" step="0.01" required inputMode="decimal" defaultValue={editingCoupon?.discount_value ?? ''} /></label>
                <label>
                  حد الاستخدام <span className="optional">اختياري</span>
                  <input name="usage_limit" type="number" min="1" step="1" inputMode="numeric" placeholder="بلا حد" defaultValue={editingCoupon?.usage_limit ?? ''} />
                </label>
              </div>
              <div className="form-row">
                <label>
                  الحد الأدنى للطلب <span className="optional">اختياري</span>
                  <input
                    name="min_order_iqd"
                    type="number"
                    min="1"
                    step="1"
                    inputMode="numeric"
                    placeholder="بلا حد"
                    defaultValue={editingCoupon?.min_order_iqd ?? ''}
                  />
                </label>
                <label>
                  الحد الأقصى للخصم <span className="optional">اختياري</span>
                  <input
                    name="max_discount_iqd"
                    type="number"
                    min="1"
                    step="1"
                    inputMode="numeric"
                    placeholder="بلا حد"
                    defaultValue={editingCoupon?.max_discount_iqd ?? ''}
                  />
                </label>
              </div>
              <div className="form-row">
                <label>
                  تاريخ البداية <span className="optional">اختياري</span>
                  <input name="starts_at" type="datetime-local" defaultValue={toDateTimeLocal(editingCoupon?.starts_at)} />
                </label>
                <label>
                  تاريخ الانتهاء <span className="optional">اختياري</span>
                  <input name="expires_at" type="datetime-local" defaultValue={toDateTimeLocal(editingCoupon?.expires_at)} />
                </label>
              </div>
              <div className="form-row">
                <label>
                  حد الاستخدام لكل عميلة <span className="optional">اختياري</span>
                  <input
                    name="per_customer_limit"
                    type="number"
                    min="1"
                    step="1"
                    inputMode="numeric"
                    placeholder="بلا حد"
                    defaultValue={editingCoupon?.per_customer_limit ?? ''}
                  />
                </label>
                <label className="coupon-once-option">
                  <input type="checkbox" name="once_per_customer" defaultChecked={editingCoupon?.once_per_customer === true} />
                  <span>استخدام مرة واحدة لكل عميلة</span>
                </label>
              </div>
              <div className="form-row">
                <label className="coupon-once-option">
                  <input type="checkbox" name="first_order_only" defaultChecked={editingCoupon?.first_order_only === true} />
                  <span>للطلب الأول فقط</span>
                </label>
              </div>
              <button className="button dark">
                {editingCoupon ? 'حفظ التعديلات' : 'إنشاء الكود'} <Plus size={17} />
              </button>
            </form>
            <div className="admin-panel">
              <div className="admin-panel-head">
                <div><h2>الأكواد الحالية</h2><p>عدد مرات الاستخدام وحالة كل كود.</p></div>
              </div>
              {coupons.length ? (
                <div className="coupon-admin-list">
                  {coupons.map((coupon) => (
                    <div className="coupon-admin-row" key={coupon.id}>
                      <div>
                        <b dir="ltr">{coupon.code}</b>
                        <span>{couponValueLabel(coupon)}</span>
                        <span>
                          الاستخدامات: {formatCount(Number(coupon.used_count))}
                          {coupon.usage_limit ? ` / ${formatCount(Number(coupon.usage_limit))}` : ''}
                        </span>
                        {coupon.min_order_iqd ? (
                          <span>الحد الأدنى للطلب: {formatIQD(Number(coupon.min_order_iqd))}</span>
                        ) : null}
                        {coupon.once_per_customer ? (
                          <span>مرة واحدة لكل عميلة</span>
                        ) : coupon.per_customer_limit ? (
                          <span>حد الاستخدام لكل عميلة: {formatCount(Number(coupon.per_customer_limit))}</span>
                        ) : null}
                        {coupon.first_order_only ? <span>للطلب الأول فقط</span> : null}
                        {coupon.max_discount_iqd ? (
                          <span>الحد الأقصى للخصم: {formatIQD(Number(coupon.max_discount_iqd))}</span>
                        ) : null}
                        {coupon.starts_at ? (
                          <span>يبدأ: {new Date(coupon.starts_at).toLocaleString('ar-IQ')}</span>
                        ) : null}
                        {coupon.expires_at ? (
                          <span>ينتهي: {new Date(coupon.expires_at).toLocaleString('ar-IQ')}</span>
                        ) : null}
                      </div>
                      <span className={`coupon-state ${coupon.is_active ? 'is-active' : ''}`}>
                        {coupon.is_active ? 'مفعّل' : 'موقوف'}
                      </span>
                      <button type="button" className="order-view" onClick={() => setEditingCoupon(coupon)}>
                        تعديل
                      </button>
                      <button type="button" className="order-view" onClick={() => toggleCoupon(coupon)}>
                        {coupon.is_active ? 'إيقاف' : 'تفعيل'}
                      </button>
                      <button
                        type="button"
                        className="delete-btn coupon-delete-btn"
                        onClick={() => deleteCoupon(coupon)}
                        aria-label={`حذف ${coupon.code}`}
                      >
                        <Trash2 size={17} />
                      </button>
                    </div>
                  ))}
                </div>
              ) : (
                <p className="admin-empty">لا توجد أكواد خصم حتى الآن.</p>
              )}
            </div>
            <div className="admin-panel">
              <div className="admin-panel-head">
                <div>
                  <h2>سجل استخدام أكواد الخصم</h2>
                  <p>الطلبات التي استخدمت كود خصم، مع قيمة الخصم وحالتها.</p>
                </div>
              </div>
              {orders.some((o) => o.coupon_code) ? (
                <div className="table-scroll">
                  <table className="orders-table">
                    <thead>
                      <tr>
                        <th>رقم الطلب</th>
                        <th>الكود</th>
                        <th>الخصم</th>
                        <th>الحالة</th>
                        <th>التاريخ</th>
                      </tr>
                    </thead>
                    <tbody>
                      {orders
                        .filter((o) => o.coupon_code)
                        .map((o) => (
                          <tr key={o.id}>
                            <td dir="ltr">{o.order_number}</td>
                            <td dir="ltr">{o.coupon_code}</td>
                            <td>{formatIQD(Number(o.discount_iqd))}</td>
                            <td>{ORDER_STATUS[o.status]?.label || o.status}</td>
                            <td>{new Date(o.created_at).toLocaleDateString('ar-IQ')}</td>
                          </tr>
                        ))}
                    </tbody>
                  </table>
                </div>
              ) : (
                <p className="admin-empty">لا توجد طلبات استخدمت أكواد خصم بعد.</p>
              )}
            </div>
          </>
        )}

        {tab === 'categories' && (
          <>
            <div className="admin-page-head">
              <div>
                <h1>التصنيفات</h1>
                <p>إضافة التصنيفات وتعديل أسمائها وترتيبها وحالتها؛ تظهر التصنيفات المفعّلة في المتجر.</p>
              </div>
              <div className="admin-page-actions">
                <button
                  type="button"
                  className="button dark"
                  onClick={() =>
                    setEditingCategory({
                      id: '',
                      name: '',
                      name_en: '',
                      description_ar: '',
                      description_en: '',
                      image_url: '',
                      sort_order: adminCategories.length + 1,
                      is_active: true,
                    })
                  }
                >
                  <Plus size={17} /> إضافة تصنيف
                </button>
              </div>
            </div>
            <div className="admin-panel">
              {adminCategories.length ? (
                <div className="table-scroll">
                  <table className="orders-table">
                    <thead>
                      <tr>
                        <th>الاسم</th>
                        <th>الاسم الإنجليزي</th>
                        <th>المعرّف</th>
                        <th>الترتيب</th>
                        <th>الحالة</th>
                        <th>المنتجات</th>
                        <th></th>
                      </tr>
                    </thead>
                    <tbody>
                      {adminCategories.map((c) => (
                        <tr key={c.id}>
                          <td>{c.name}</td>
                          <td dir="ltr">{c.name_en || '—'}</td>
                          <td dir="ltr">{c.id}</td>
                          <td>{formatCount(Number(c.sort_order) || 0)}</td>
                          <td>{c.is_active ? 'مفعّل' : 'موقوف'}</td>
                          <td>{formatCount(products.filter((p) => p.category_id === c.id).length)}</td>
                          <td>
                            <button type="button" className="order-view" onClick={() => setEditingCategory(c)}>
                              تعديل
                            </button>{' '}
                            <button
                              type="button"
                              className="delete-btn"
                              aria-label={`حذف ${c.name}`}
                              onClick={() => void deleteCategory(c)}
                            >
                              <Trash2 size={16} />
                            </button>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              ) : (
                <p className="admin-empty">لا توجد تصنيفات؛ أضيفي أول تصنيف.</p>
              )}
            </div>
          </>
        )}

        {tab === 'inventory' && (
          <>
            <div className="admin-page-head">
              <div>
                <h1>المخزون</h1>
                <p>الكميات الحالية، القطع المنخفضة والنافدة، وسجل حركات المخزون.</p>
              </div>
            </div>
            <div className="stats-grid">
              <div><span>إجمالي الوحدات</span><b>{formatCount(products.reduce((n, p) => n + p.stock_quantity, 0))}</b><Package size={18} /></div>
              <div><span>مخزون منخفض (1-2)</span><b>{formatCount(products.filter((p) => p.stock_quantity > 0 && p.stock_quantity <= 2).length)}</b><AlertCircle size={18} /></div>
              <div><span>نفدت الكمية</span><b>{formatCount(products.filter((p) => p.stock_quantity === 0).length)}</b><AlertCircle size={18} /></div>
            </div>
            <div className="admin-panel">
              <div className="admin-panel-head">
                <div><h2>تحتاج انتباه</h2><p>القطع التي نفدت أو بقي منها 1-2 فقط.</p></div>
              </div>
              {products.some((p) => p.stock_quantity <= 2) ? (
                <div className="table-scroll">
                  <table className="orders-table">
                    <thead><tr><th>المنتج</th><th>الرمز</th><th>المخزون</th></tr></thead>
                    <tbody>
                      {products.filter((p) => p.stock_quantity <= 2).map((p) => (
                        <tr key={p.id}>
                          <td>{p.name}</td>
                          <td dir="ltr">{p.sku}</td>
                          <td><b>{formatCount(p.stock_quantity)}</b></td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              ) : (
                <p className="admin-empty">لا توجد قطع منخفضة أو نافدة حالياً.</p>
              )}
            </div>
            <div className="admin-panel">
              <div className="admin-panel-head">
                <div><h2>سجل حركات المخزون</h2><p>آخر 100 تغيير على كميات المنتجات.</p></div>
                {shownMovements.length > 0 && (
                  <button type="button" className="button outline" onClick={exportMovementsCsv}>
                    تصدير حركة المخزون
                  </button>
                )}
              </div>
              {movements.length > 0 && (
                <div className="admin-products-tools admin-products-filter">
                  <input
                    type="search"
                    aria-label="البحث في حركات المخزون"
                    placeholder="ابحث باسم المنتج أو رمز SKU أو السبب"
                    value={movementQuery}
                    onChange={(e) => setMovementQuery(e.target.value)}
                  />
                  <button
                    type="button"
                    className="order-view order-gov-clear"
                    onClick={() => setMovementQuery('')}
                    disabled={!movementQuery}
                  >
                    مسح البحث
                  </button>
                </div>
              )}
              {movements.length ? (
                shownMovements.length ? (
                  <div className="table-scroll">
                    <table className="orders-table">
                      <thead><tr><th>المنتج</th><th>الرمز</th><th>التغيير</th><th>السبب</th><th>التاريخ</th></tr></thead>
                      <tbody>
                        {shownMovements.map((m) => (
                          <tr key={m.id}>
                            <td>{m.product?.name || '—'}</td>
                            <td dir="ltr">{m.product?.sku || '—'}</td>
                            <td dir="ltr">{Number(m.delta) > 0 ? `+${formatCount(Number(m.delta))}` : formatCount(Number(m.delta))}</td>
                            <td>{m.reason}</td>
                            <td>{new Date(m.created_at).toLocaleString('ar-IQ')}</td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                ) : (
                  <p className="admin-empty">لا توجد حركات مخزون مطابقة.</p>
                )
              ) : (
                <p className="admin-empty">يظهر سجل الحركات بعد تطبيق ترحيل المخزون وتعديل كميات المنتجات.</p>
              )}
            </div>
          </>
        )}

        {tab === 'customers' && (
          <>
            <div className="admin-page-head">
              <div>
                <h1>العملاء</h1>
                <p>العملاء المسجّلون عند الطلبات، مع عدد طلبات كل عميلة.</p>
              </div>
            </div>
            <div className="admin-panel">
              <div className="admin-products-tools">
                <input
                  type="search"
                  aria-label="البحث في العملاء"
                  placeholder="ابحث بالاسم أو رقم الهاتف"
                  value={customerQuery}
                  onChange={(e) => setCustomerQuery(e.target.value)}
                />
              </div>
              {customerRows.length ? (
                <div className="table-scroll">
                  <table className="orders-table">
                    <thead>
                      <tr>
                        <th>الاسم</th>
                        <th>الهاتف</th>
                        <th>الطلبات</th>
                        <th>التسجيل</th>
                        <th>تواصل</th>
                        <th>التفاصيل</th>
                      </tr>
                    </thead>
                    <tbody>
                      {customerRows.map((c) => {
                        const customerOrders = orders.filter((o) => o.phone === c.phone);
                        const orderCount = customerOrders.length;
                        const wa = normalizeWhatsAppPhone(c.phone);
                        const isOpen = expandedCustomer === c.id;
                        const activeOrders = customerOrders.filter((o) => o.status !== 'cancelled');
                        const spent = activeOrders.reduce((sum, o) => sum + Number(o.total_iqd || 0), 0);
                        return (
                          <Fragment key={c.id}>
                            <tr>
                              <td>{c.full_name}</td>
                              <td dir="ltr">{c.phone}</td>
                              <td>{formatCount(orderCount)}</td>
                              <td>{new Date(c.created_at).toLocaleDateString('ar-IQ')}</td>
                              <td>
                                {wa ? (
                                  <a className="order-view" href={`https://wa.me/${wa}`} target="_blank" rel="noreferrer">
                                    واتساب
                                  </a>
                                ) : (
                                  '—'
                                )}
                              </td>
                              <td>
                                <button
                                  type="button"
                                  className="order-view"
                                  aria-expanded={isOpen}
                                  onClick={() => setExpandedCustomer(isOpen ? null : c.id)}
                                >
                                  {isOpen ? 'إخفاء الطلبات' : 'عرض الطلبات'}
                                </button>
                              </td>
                            </tr>
                            {isOpen && (
                              <tr className="customer-orders-row">
                                <td colSpan={6}>
                                  {customerOrders.length ? (
                                    <>
                                      <p className="customer-orders-summary">
                                        عدد الطلبات: {formatCount(customerOrders.length)} · مجموع المشتريات
                                        (غير الملغاة): {formatIQD(spent)}
                                      </p>
                                      <div className="table-scroll">
                                        <table className="orders-table customer-orders-table">
                                          <thead>
                                            <tr>
                                              <th>رقم الطلب</th>
                                              <th>التاريخ</th>
                                              <th>الحالة</th>
                                              <th>الإجمالي</th>
                                              <th>التفاصيل</th>
                                            </tr>
                                          </thead>
                                          <tbody>
                                            {customerOrders.map((o) => (
                                              <tr key={o.id}>
                                                <td><b dir="ltr">{o.order_number}</b></td>
                                                <td>{new Date(o.created_at).toLocaleDateString('ar-IQ')}</td>
                                                <td>{ORDER_STATUS[o.status]?.label || o.status}</td>
                                                <td>{formatIQD(Number(o.total_iqd))}</td>
                                                <td>
                                                  <button
                                                    type="button"
                                                    className="order-view"
                                                    onClick={() => setCustomerDetailOrder(o)}
                                                  >
                                                    عرض
                                                  </button>
                                                </td>
                                              </tr>
                                            ))}
                                          </tbody>
                                        </table>
                                      </div>
                                    </>
                                  ) : (
                                    <p className="admin-empty">لا توجد طلبات لهذه العميلة.</p>
                                  )}
                                </td>
                              </tr>
                            )}
                          </Fragment>
                        );
                      })}
                    </tbody>
                  </table>
                </div>
              ) : (
                <p className="admin-empty">لا يوجد عملاء بعد؛ يُسجَّل العميل تلقائياً عند أول طلب.</p>
              )}
            </div>
            {customerDetailOrder && (
              <OrderDetailModal
                order={customerDetailOrder}
                onClose={() => setCustomerDetailOrder(null)}
                onOrderUpdated={updateOrderNote}
                storeSettings={settings}
              />
            )}
          </>
        )}

        {tab === 'reports' && (
          <>
            <div className="admin-page-head">
              <div>
                <h1>التقارير</h1>
                <p>ملخص مالي من الطلبات الحقيقية دون احتساب الطلبات الملغاة أو المرتجعة.</p>
              </div>
            </div>
            <div className="stats-grid">
              <div><span>قيمة الطلبات النشطة</span><b>{formatIQD(activeOrderValue)}</b><ShoppingBag size={18} /></div>
              <div><span>إيرادات الطلبات الموصلة</span><b>{formatIQD(totalRevenue)}</b><CheckCircle2 size={18} /></div>
              <div><span>إجمالي الخصومات</span><b>{formatIQD(totalDiscounts)}</b><Ticket size={18} /></div>
              <div><span>رسوم التوصيل المحصلة</span><b>{formatIQD(totalDeliveryCollected)}</b><Truck size={18} /></div>
            </div>
            <div className="admin-panel">
              <div className="admin-panel-head">
                <div>
                  <h2>المبيعات حسب المحافظة</h2>
                  <p>عدد الطلبات المؤكدة والمكتملة وإجمالي المبيعات لكل محافظة.</p>
                </div>
                {govReport.length > 0 && (
                  <button type="button" className="button outline" onClick={exportGovCsv}>
                    تصدير التقرير
                  </button>
                )}
              </div>
              {govReport.length ? (
                <div className="table-scroll">
                  <table className="orders-table gov-report">
                    <thead>
                      <tr>
                        <th>المحافظة</th>
                        <th>طلبات مؤكدة</th>
                        <th>طلبات مكتملة</th>
                        <th>إجمالي المبيعات</th>
                      </tr>
                    </thead>
                    <tbody>
                      {govReport.map((row) => (
                        <tr key={row.governorate}>
                          <td>{row.governorate}</td>
                          <td>{formatCount(row.confirmed)}</td>
                          <td>{formatCount(row.delivered)}</td>
                          <td><b>{formatIQD(row.sales)}</b></td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              ) : (
                <p className="admin-empty">تظهر التقارير بعد تسجيل الطلبات.</p>
              )}
            </div>
            <div className="admin-panel">
              <div className="admin-panel-head">
                <div>
                  <h2>المبيعات حسب التصنيف</h2>
                  <p>عدد القطع المبيعة وإجمالي المبيعات لكل تصنيف من الطلبات المؤكدة والمكتملة.</p>
                </div>
                {categorySalesReport.length > 0 && (
                  <button type="button" className="button outline" onClick={exportCategorySalesCsv}>
                    تصدير التقرير
                  </button>
                )}
              </div>
              {categorySalesReport.length ? (
                <div className="table-scroll">
                  <table className="orders-table">
                    <thead>
                      <tr>
                        <th>التصنيف</th>
                        <th>عدد القطع المبيعة</th>
                        <th>إجمالي المبيعات</th>
                      </tr>
                    </thead>
                    <tbody>
                      {categorySalesReport.map((row) => (
                        <tr key={row.key}>
                          <td>{row.name}</td>
                          <td>{formatCount(row.quantity)}</td>
                          <td><b>{formatIQD(row.sales)}</b></td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              ) : (
                <p className="admin-empty">تظهر مبيعات التصنيفات بعد تسجيل الطلبات المؤكدة والمكتملة.</p>
              )}
            </div>
            <div className="admin-panel">
              <div className="admin-panel-head">
                <div>
                  <h2>أداء أكواد الخصم</h2>
                  <p>عدد الطلبات التي استخدمت كل كود وإجمالي الخصومات والمبيعات بعد الخصم.</p>
                </div>
                {couponReport.length > 0 && (
                  <button type="button" className="button outline" onClick={exportCouponReportCsv}>
                    تصدير التقرير
                  </button>
                )}
              </div>
              {couponReport.length ? (
                <div className="table-scroll">
                  <table className="orders-table">
                    <thead>
                      <tr>
                        <th>الكود</th>
                        <th>عدد الطلبات</th>
                        <th>إجمالي الخصومات</th>
                        <th>إجمالي المبيعات بعد الخصم</th>
                        <th>عدد الاستخدامات المسجل</th>
                        <th>الحالة</th>
                      </tr>
                    </thead>
                    <tbody>
                      {couponReport.map((row) => (
                        <tr key={row.id}>
                          <td dir="ltr">{row.code}</td>
                          <td>{formatCount(row.orders)}</td>
                          <td>{formatIQD(row.discounts)}</td>
                          <td><b>{formatIQD(row.sales)}</b></td>
                          <td>{formatCount(row.usedCount)}</td>
                          <td>{row.isActive ? 'مفعّل' : 'موقوف'}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              ) : (
                <p className="admin-empty">لا توجد أكواد خصم حتى الآن.</p>
              )}
            </div>
            <div className="admin-panel">
              <div className="admin-panel-head">
                <div>
                  <h2>العملاء الأكثر شراءً</h2>
                  <p>إجمالي مشتريات كل عميلة من الطلبات غير الملغاة والمرتجعة.</p>
                </div>
                {topCustomersReport.length > 0 && (
                  <button type="button" className="button outline" onClick={exportTopCustomersCsv}>
                    تصدير التقرير
                  </button>
                )}
              </div>
              {topCustomersReport.length ? (
                <div className="table-scroll">
                  <table className="orders-table">
                    <thead>
                      <tr>
                        <th>العميلة</th>
                        <th>رقم الهاتف</th>
                        <th>عدد الطلبات</th>
                        <th>إجمالي المشتريات</th>
                        <th>آخر طلب</th>
                      </tr>
                    </thead>
                    <tbody>
                      {topCustomersReport.map((row) => (
                        <tr key={row.key}>
                          <td>{row.name}</td>
                          <td dir="ltr">{row.phone || '—'}</td>
                          <td>{formatCount(row.orders)}</td>
                          <td><b>{formatIQD(row.total)}</b></td>
                          <td>
                            {row.lastOrderAt
                              ? new Date(row.lastOrderAt).toLocaleDateString('ar-IQ')
                              : '—'}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              ) : (
                <p className="admin-empty">تظهر بيانات العملاء بعد تسجيل الطلبات.</p>
              )}
            </div>
            <div className="admin-panel">
              <div className="admin-panel-head">
                <div>
                  <h2>آخر الطلبات</h2>
                  <p>أحدث عشرة طلبات مسجلة في المتجر.</p>
                </div>
              </div>
              {orders.length ? (
                <div className="table-scroll">
                  <table className="orders-table">
                    <thead>
                      <tr>
                        <th>رقم الطلب</th>
                        <th>العميلة</th>
                        <th>الإجمالي</th>
                        <th>الحالة</th>
                        <th>التاريخ</th>
                      </tr>
                    </thead>
                    <tbody>
                      {orders.slice(0, 10).map((o) => (
                        <tr key={o.id}>
                          <td dir="ltr">{o.order_number}</td>
                          <td>{o.customer_name}</td>
                          <td>{formatIQD(Number(o.total_iqd))}</td>
                          <td>{ORDER_STATUS[o.status]?.label || o.status}</td>
                          <td>{new Date(o.created_at).toLocaleDateString('ar-IQ')}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              ) : (
                <p className="admin-empty">لا توجد طلبات مسجلة حتى الآن.</p>
              )}
            </div>
          </>
        )}

        {tab === 'activity' && (
          <>
            <div className="admin-page-head">
              <div>
                <h1>سجل النشاط</h1>
                <p>سجل التغييرات الإدارية على المنتجات والطلبات والكوبونات والتصنيفات والإعدادات.</p>
              </div>
              {shownActivityLogs.length > 0 && (
                <div className="admin-page-actions">
                  <button type="button" className="button outline" onClick={exportActivityCsv}>
                    تصدير السجل
                  </button>
                </div>
              )}
            </div>
            <div className="admin-panel">
              <div className="admin-products-tools">
                <input
                  type="search"
                  aria-label="البحث في سجل النشاط"
                  placeholder="ابحث في النشاط"
                  value={activityQuery}
                  onChange={(e) => setActivityQuery(e.target.value)}
                />
                <select
                  aria-label="تصفية حسب الكيان"
                  value={activityEntity}
                  onChange={(e) => setActivityEntity(e.target.value)}
                >
                  <option value="all">كل الكيانات</option>
                  <option value="products">المنتجات</option>
                  <option value="orders">الطلبات</option>
                  <option value="coupons">الكوبونات</option>
                  <option value="categories">التصنيفات</option>
                  <option value="store_settings">الإعدادات</option>
                  <option value="admin">أحداث إدارية</option>
                </select>
              </div>
              {shownActivityLogs.length ? (
                <div className="table-scroll">
                  <table className="orders-table">
                    <thead>
                      <tr>
                        <th>التاريخ</th>
                        <th>المستخدم</th>
                        <th>العملية</th>
                        <th>الكيان</th>
                        <th>المعرّف</th>
                        <th>التفاصيل</th>
                      </tr>
                    </thead>
                    <tbody>
                      {shownActivityLogs
                        .map((log) => {
                          const changed = log.new_values
                            ? Object.keys(log.new_values).filter(
                                (k) => !log.old_values || JSON.stringify(log.old_values[k]) !== JSON.stringify(log.new_values[k]),
                              )
                            : [];
                          return (
                            <tr key={log.id}>
                              <td>{new Date(log.created_at).toLocaleString('ar-IQ')}</td>
                              <td dir="ltr">{log.actor_email || '—'}</td>
                              <td>{log.action}</td>
                              <td>{log.entity}</td>
                              <td dir="ltr">{log.entity_id || '—'}</td>
                              <td dir="ltr">{changed.slice(0, 6).join(', ') || (log.action === 'delete' ? '—' : '—')}</td>
                            </tr>
                          );
                        })}
                    </tbody>
                  </table>
                </div>
              ) : activityLogs.length ? (
                <p className="admin-empty">لا توجد سجلات مطابقة.</p>
              ) : (
                <p className="admin-empty">يظهر سجل النشاط بعد تطبيق ترحيل سجل النشاط وتنفيذ تغييرات إدارية.</p>
              )}
            </div>
          </>
        )}

        {tab === 'security' && (
          <>
            <div className="admin-page-head">
              <div>
                <h1>الأمان</h1>
                <p>تحديث كلمة مرور حساب الإدارة المسجّل حالياً.</p>
              </div>
            </div>
            <form className="admin-panel settings-form" onSubmit={saveAdminPassword}>
              <label>
                كلمة المرور الجديدة
                <input
                  type="password"
                  minLength={8}
                  required
                  autoComplete="new-password"
                  value={newPassword}
                  onChange={(e) => setNewPassword(e.target.value)}
                />
              </label>
              <label>
                تأكيد كلمة المرور
                <input
                  type="password"
                  minLength={8}
                  required
                  autoComplete="new-password"
                  value={confirmPassword}
                  onChange={(e) => setConfirmPassword(e.target.value)}
                />
              </label>
              {passwordError && <div className="form-error" role="alert">{passwordError}</div>}
              <button className="button dark" disabled={passwordSaving}>
                {passwordSaving ? 'جارٍ الحفظ...' : 'تحديث كلمة المرور'}
              </button>
              <small className="settings-note">
                تُحدَّث كلمة المرور مباشرة في حساب Supabase Auth الحالي؛ لا تُخزَّن في ملفات الموقع.
              </small>
            </form>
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
              <label>
                حد الشحن المجاني (د.ع)
                <input
                  name="free_shipping_threshold"
                  type="number"
                  min="0"
                  max="100000000"
                  step="1"
                  inputMode="numeric"
                  required
                  defaultValue={settings.free_shipping_threshold ?? 0}
                />
                <small>اجعلي الحد 0 لتعطيل الشحن المجاني.</small>
              </label>
              <fieldset className="fee-grid">
                <legend>أجور التوصيل لكل محافظة (د.ع)</legend>
                <small className="settings-note">اتركي الحقل فارغاً لتعطيل التوصيل إلى المحافظة.</small>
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
                      defaultValue={settings.delivery_fees?.[g] === null ? '' : (settings.delivery_fees?.[g] ?? '')}
                    />
                  </label>
                ))}
              </fieldset>
              <label className="settings-check">
                <input type="checkbox" name="show_prices" defaultChecked={settings.show_prices === true} />
                إظهار الأسعار في المتجر
              </label>
              <small className="settings-note">
                عند إيقافه تظهر عبارة «السعر عند الطلب» في واجهة المتجر، وتبقى الأسعار ظاهرة هنا في لوحة الإدارة.
              </small>
              <label>
                رسالة التوصيل
                <input
                  name="delivery_note"
                  defaultValue={settings.delivery_note || ''}
                  placeholder="مثال: التوصيل خلال 2-4 أيام عمل"
                />
                <small>تظهر رسالة مختصرة في صفحة إتمام الطلب عند إدخالها.</small>
              </label>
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

        {editingCategory && (
          <div className="modal-scrim" onMouseDown={() => setEditingCategory(null)} role="presentation">
            <div
              className="admin-product-modal"
              ref={editingCategoryRef}
              role="dialog"
              aria-modal="true"
              aria-labelledby="edit-category-title"
              data-lenis-prevent
              onMouseDown={(e) => e.stopPropagation()}
            >
              <button className="modal-close icon-btn" aria-label="إغلاق" onClick={() => setEditingCategory(null)}>
                <X size={20} />
              </button>
              <h2 id="edit-category-title">{editingCategory.id ? 'تعديل التصنيف' : 'إضافة تصنيف'}</h2>
              <form onSubmit={saveCategory}>
                <div className="form-row">
                  <label>
                    الاسم بالعربية
                    <input name="name" required defaultValue={editingCategory.name} />
                  </label>
                  <label>
                    الاسم بالإنجليزية
                    <input name="name_en" dir="ltr" defaultValue={editingCategory.name_en || ''} />
                  </label>
                </div>
                <label>
                  المعرّف (أحرف إنجليزية صغيرة وأرقام وشرطات)
                  <input
                    name="id"
                    required
                    dir="ltr"
                    pattern="[a-z0-9]+(-[a-z0-9]+)*"
                    disabled={Boolean(editingCategory.id)}
                    defaultValue={editingCategory.id}
                  />
                </label>
                <label>
                  الوصف بالعربية
                  <textarea name="description_ar" rows={2} defaultValue={editingCategory.description_ar || ''} />
                </label>
                <label>
                  الوصف بالإنجليزية
                  <textarea name="description_en" rows={2} dir="ltr" defaultValue={editingCategory.description_en || ''} />
                </label>
                <div className="form-row">
                  <label>
                    رابط الصورة
                    <input name="image_url" dir="ltr" defaultValue={editingCategory.image_url || ''} placeholder="/products/..." />
                  </label>
                  <label>
                    ترتيب العرض
                    <input name="sort_order" type="number" min="0" max="9999" step="1" required defaultValue={editingCategory.sort_order ?? 0} />
                  </label>
                </div>
                <label className="settings-check">
                  <input type="checkbox" name="is_active" defaultChecked={editingCategory.is_active !== false} />
                  مفعّل في المتجر
                </label>
                <button className="button dark full">حفظ التصنيف <Check size={17} /></button>
              </form>
            </div>
          </div>
        )}

        {editing && (
          <div className="modal-scrim" onMouseDown={() => setEditing(null)} role="presentation">
            <div
              className="admin-product-modal"
              ref={editingProductRef}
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
                <div className="form-row">
                  <label>
                    موضع الصورة في البطاقة
                    <select name="img_pos" defaultValue={editing.img_pos || ''}>
                      <option value="">وسط (افتراضي)</option>
                      <option value="center bottom">أسفل الصورة</option>
                      <option value="center top">أعلى الصورة</option>
                    </select>
                    <small>اختاري الجهة التي تقع فيها القطعة نفسها.</small>
                  </label>
                  <label>
                    تكبير الصورة
                    <input
                      name="img_zoom"
                      type="number"
                      min="1"
                      max="4"
                      step="0.1"
                      inputMode="decimal"
                      defaultValue={editing.img_zoom ?? 1}
                    />
                    <small>1 = بلا تكبير؛ استخدميه لقص صور البانر على القطعة.</small>
                  </label>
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

function PriceQuickEdit({
  product,
  notify,
  onUpdated,
}: {
  product: Product;
  notify: (text: string, kind?: 'ok' | 'error') => void;
  onUpdated: (product: Product) => void;
}) {
  const [value, setValue] = useState(String(product.price_iqd));
  const [saving, setSaving] = useState(false);
  const savingRef = useRef(false);

  useEffect(() => {
    setValue(String(product.price_iqd));
  }, [product.id, product.price_iqd]);

  const save = async (raw: string | number) => {
    if (!supabase || savingRef.current) return;
    const text = String(raw).trim();
    const next = Number(text);
    if (
      text === '' ||
      !Number.isFinite(next) ||
      !Number.isInteger(next) ||
      next < 0 ||
      next > 1000000000
    ) {
      notify('أدخلي سعراً صحيحاً.', 'error');
      setValue(String(product.price_iqd));
      return;
    }
    if (next === product.price_iqd) {
      setValue(String(next));
      return;
    }
    savingRef.current = true;
    setSaving(true);
    const { data, error } = await supabase
      .from('products')
      .update({ price_iqd: next, updated_at: new Date().toISOString() })
      .eq('id', product.id)
      .select('*,category:categories(*)')
      .single();
    savingRef.current = false;
    setSaving(false);
    if (error || !data) {
      notify('تعذر تحديث السعر. حاولي مرة أخرى.', 'error');
      setValue(String(product.price_iqd));
      return;
    }
    setValue(String((data as Product).price_iqd));
    onUpdated(data as Product);
    notify('تم تحديث السعر.');
  };

  return (
    <div className="price-quick-edit" aria-busy={saving}>
      <span>السعر</span>
      <input
        type="number"
        min="0"
        step="1"
        inputMode="numeric"
        aria-label={`سعر ${product.name}`}
        value={value}
        disabled={saving}
        onChange={(e) => setValue(e.target.value)}
        onBlur={(e) => {
          void save(e.target.value);
        }}
        onKeyDown={(e) => {
          if (e.key === 'Enter') {
            e.preventDefault();
            (e.target as HTMLInputElement).blur();
          }
        }}
      />
      <span>د.ع</span>
      {saving ? <small>جارٍ الحفظ...</small> : null}
    </div>
  );
}

function StockQuickEdit({
  product,
  notify,
  onUpdated,
}: {
  product: Product;
  notify: (text: string, kind?: 'ok' | 'error') => void;
  onUpdated: (product: Product) => void;
}) {
  const [value, setValue] = useState(String(product.stock_quantity));
  const [saving, setSaving] = useState(false);
  const savingRef = useRef(false);

  useEffect(() => {
    setValue(String(product.stock_quantity));
  }, [product.id, product.stock_quantity]);

  const save = async (raw: string | number) => {
    if (!supabase || savingRef.current) return;
    const text = String(raw).trim();
    const next = Number(text);
    if (text === '' || !Number.isFinite(next) || !Number.isInteger(next) || next < 0) {
      notify('أدخلي كمية مخزون صحيحة.', 'error');
      setValue(String(product.stock_quantity));
      return;
    }
    if (next === product.stock_quantity) {
      setValue(String(next));
      return;
    }
    savingRef.current = true;
    setSaving(true);
    const { data, error } = await supabase
      .from('products')
      .update({ stock_quantity: next, updated_at: new Date().toISOString() })
      .eq('id', product.id)
      .select('*,category:categories(*)')
      .single();
    savingRef.current = false;
    setSaving(false);
    if (error || !data) {
      notify('تعذر تحديث المخزون. حاولي مرة أخرى.', 'error');
      setValue(String(product.stock_quantity));
      return;
    }
    setValue(String((data as Product).stock_quantity));
    onUpdated(data as Product);
    notify('تم تحديث المخزون.');
  };

  const bump = (delta: number) => {
    if (savingRef.current) return;
    const current = Number(value);
    const base =
      Number.isFinite(current) && Number.isInteger(current) && current >= 0
        ? current
        : product.stock_quantity;
    const next = Math.max(0, base + delta);
    setValue(String(next));
    void save(next);
  };

  return (
    <div className="stock-quick-edit" aria-busy={saving}>
      <button
        type="button"
        aria-label={`إنقاص مخزون ${product.name}`}
        disabled={saving || Number(value) <= 0}
        onClick={() => bump(-1)}
      >
        <Minus size={14} />
      </button>
      <input
        type="number"
        min="0"
        step="1"
        inputMode="numeric"
        aria-label={`كمية مخزون ${product.name}`}
        value={value}
        disabled={saving}
        onChange={(e) => setValue(e.target.value)}
        onBlur={(e) => {
          void save(e.target.value);
        }}
        onKeyDown={(e) => {
          if (e.key === 'Enter') {
            e.preventDefault();
            (e.target as HTMLInputElement).blur();
          }
        }}
      />
      <button
        type="button"
        aria-label={`زيادة مخزون ${product.name}`}
        disabled={saving}
        onClick={() => bump(1)}
      >
        <Plus size={14} />
      </button>
      {saving ? <small>جارٍ الحفظ...</small> : null}
    </div>
  );
}

function OrderTable({
  orders,
  onStatus,
  onOrderUpdated,
  storeSettings,
}: {
  orders: any[];
  onStatus: (id: string, status: string) => void;
  onOrderUpdated?: (id: string, admin_note: string | null) => void;
  storeSettings?: StoreSettings | null;
}) {
  const labels = ORDER_STATUS;
  const [detail, setDetail] = useState<any>(null);
  const openDetail = (order: any) => setDetail(order);
  const [query, setQuery] = useState('');
  const [statusFilter, setStatusFilter] = useState('all');
  const [govFilter, setGovFilter] = useState('all');
  const [dateOrder, setDateOrder] = useState<'newest' | 'oldest'>('newest');
  const [fromDate, setFromDate] = useState('');
  const [toDate, setToDate] = useState('');
  const localDay = (value: string) => {
    const d = new Date(value);
    if (Number.isNaN(d.getTime())) return '';
    return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
  };
  const matchesDateRange = (value: string) => {
    const day = localDay(value);
    if (!day) return true;
    if (fromDate && day < fromDate) return false;
    if (toDate && day > toDate) return false;
    return true;
  };
  const orderGovernorates = Array.from(
    new Set(orders.map((o) => String(o.governorate || '').trim()).filter(Boolean)),
  ).sort((a, b) => a.localeCompare(b, 'ar-IQ'));
  const visible = orders
    .filter(
      (o) =>
        (statusFilter === 'all' || o.status === statusFilter) &&
        (govFilter === 'all' || String(o.governorate || '').trim() === govFilter) &&
        matchesDateRange(o.created_at) &&
        (!query || `${o.order_number} ${o.customer_name} ${o.phone}`.toLowerCase().includes(query.toLowerCase())),
    )
    .sort((a, b) => {
      const diff = new Date(a.created_at).getTime() - new Date(b.created_at).getTime();
      return dateOrder === 'oldest' ? diff : -diff;
    });

  const exportCsv = () => {
    const csvCell = (value: unknown) => `"${String(value ?? '').replace(/"/g, '""')}"`;
    const rows = [
      ['رقم الطلب', 'اسم العميلة', 'الهاتف', 'المحافظة', 'الإجمالي', 'الحالة', 'التاريخ'],
      ...visible.map((o) => [
        o.order_number,
        o.customer_name,
        o.phone,
        o.governorate,
        Number(o.total_iqd),
        labels[o.status]?.label || o.status,
        o.created_at,
      ]),
    ];
    const csv = '\uFEFF' + rows.map((row) => row.map(csvCell).join(',')).join('\r\n');
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = `at-silver-orders-${new Date().toISOString().slice(0, 10)}.csv`;
    document.body.appendChild(link);
    link.click();
    link.remove();
    URL.revokeObjectURL(url);
  };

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
          {Object.entries(labels).map(([value, item]) => <option key={value} value={value}>{item.label}</option>)}
        </select>
        <select
          aria-label="تصفية حسب المحافظة"
          value={govFilter}
          onChange={(e) => setGovFilter(e.target.value)}
        >
          <option value="all">كل المحافظات</option>
          {orderGovernorates.map((gov) => (
            <option key={gov} value={gov}>{gov}</option>
          ))}
        </select>
        <button
          type="button"
          className="order-view order-gov-clear"
          onClick={() => setGovFilter('all')}
          disabled={govFilter === 'all'}
        >
          مسح المحافظة
        </button>
        <select
          aria-label="ترتيب حسب التاريخ"
          value={dateOrder}
          onChange={(e) => setDateOrder(e.target.value === 'oldest' ? 'oldest' : 'newest')}
        >
          <option value="newest">الأحدث أولاً</option>
          <option value="oldest">الأقدم أولاً</option>
        </select>
        <label className="order-date-field">
          من تاريخ
          <input type="date" value={fromDate} onChange={(e) => setFromDate(e.target.value)} />
        </label>
        <label className="order-date-field">
          إلى تاريخ
          <input type="date" value={toDate} onChange={(e) => setToDate(e.target.value)} />
        </label>
        <button
          type="button"
          className="order-view order-date-clear"
          onClick={() => {
            setFromDate('');
            setToDate('');
          }}
          disabled={!fromDate && !toDate}
        >
          مسح الفترة
        </button>
        <button type="button" className="button outline order-export" onClick={exportCsv}>
          تصدير الطلبات
        </button>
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
                    {nextOrderStatuses(o.status).map((value) => (
                      <option key={value} value={value}>{labels[value]?.label || value}</option>
                    ))}
                  </select>
                </td>
                <td><button className="order-view" onClick={() => openDetail(o)}>عرض</button></td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      {!visible.length && (
        <p className="admin-empty">{orders.length ? 'لا توجد طلبات تطابق البحث.' : 'لا توجد طلبات مسجلة حتى الآن.'}</p>
      )}
      {detail && (
        <OrderDetailModal
          order={detail}
          onClose={() => setDetail(null)}
          onOrderUpdated={onOrderUpdated}
          storeSettings={storeSettings}
        />
      )}
    </div>
  );
}

function OrderDetailModal({
  order,
  onClose,
  onOrderUpdated,
  storeSettings,
}: {
  order: any;
  onClose: () => void;
  onOrderUpdated?: (id: string, admin_note: string | null) => void;
  storeSettings?: StoreSettings | null;
}) {
  const labels = ORDER_STATUS;
  const invoiceStoreName = storeSettings?.store_name || 'AT SILVER';
  const invoiceLogo = storeSettings?.logo_url || '/at-silver-logo.png';
  const invoicePhone = storeSettings?.phone || '';
  const [detailNotify, setDetailNotify] = useState<boolean | null>(null);
  const [noteDraft, setNoteDraft] = useState(order.admin_note || '');
  const [noteSaving, setNoteSaving] = useState(false);
  const [noteMessage, setNoteMessage] = useState('');
  const detailRef = useRef<HTMLDivElement>(null);
  const waCustomerLink = (includeUpdates: boolean) => {
    const digits = String(order.phone || '').replace(/\D/g, '');
    const intl = digits.startsWith('964') ? digits : `964${digits.replace(/^0/, '')}`;
    const trackLink = `${window.location.origin}/track?order=${encodeURIComponent(order.order_number)}&phone=${encodeURIComponent(order.phone || '')}`;
    const text = includeUpdates
      ? `مرحباً ${order.customer_name}،\nتحديث بخصوص طلبك رقم ${order.order_number} من ${invoiceStoreName}.\nالحالة الحالية: ${labels[order.status]?.label || order.status}.\nتتبّعي طلبك: ${trackLink}`
      : `مرحباً ${order.customer_name}،\nبخصوص طلبك رقم ${order.order_number} من ${invoiceStoreName}.\nيمكنك متابعة حالته في أي وقت من هذا الرابط: ${trackLink}`;
    return `https://wa.me/${intl}?text=${encodeURIComponent(text)}`;
  };

  useFocusTrap(true, detailRef, onClose);

  useEffect(() => {
    setDetailNotify(null);
    if (!order.phone || !supabase) return;
    supabase
      .from('profiles')
      .select('whatsapp_updates')
      .eq('phone', order.phone)
      .maybeSingle()
      .then(({ data }) => {
        const row = data as { whatsapp_updates?: boolean } | null;
        setDetailNotify(row ? row.whatsapp_updates !== false : true);
      });
  }, [order]);

  const saveAdminNote = async () => {
    if (!supabase || noteSaving) return;
    setNoteSaving(true);
    setNoteMessage('');
    const note = noteDraft.trim();
    const { error } = await supabase
      .from('orders')
      .update({ admin_note: note || null })
      .eq('id', order.id);
    setNoteSaving(false);
    if (error) {
      setNoteMessage('تعذر حفظ الملاحظة. حاولي مرة أخرى.');
      return;
    }
    onOrderUpdated?.(order.id, note || null);
    setNoteMessage('تم حفظ الملاحظة.');
  };

  const paymentLabel =
    !order.payment_method || order.payment_method === 'cod'
      ? 'الدفع عند الاستلام'
      : String(order.payment_method);
  const printDocument = (mode: 'invoice' | 'label' | 'packing') => {
    document.body.dataset.printMode = mode;
    window.print();
  };

  useEffect(
    () => () => {
      delete document.body.dataset.printMode;
    },
    [],
  );

  return (
    <>
      <div className="modal-scrim" onMouseDown={onClose} role="presentation">
        <div
          className="admin-product-modal order-detail"
          ref={detailRef}
          role="dialog"
          aria-modal="true"
          aria-labelledby="order-detail-title"
          data-lenis-prevent
          onMouseDown={(e) => e.stopPropagation()}
        >
          <button className="modal-close icon-btn" aria-label="إغلاق" onClick={onClose}><X size={20} /></button>
          <h2 id="order-detail-title">الطلب <span dir="ltr">{order.order_number}</span></h2>
          <div className="order-detail-grid">
            <div><span>العميل</span><b>{order.customer_name}</b></div>
            <div><span>الهاتف</span><b dir="ltr">{order.phone}</b></div>
            <div className="wide"><span>العنوان</span><b>{order.governorate}، {order.city}، {order.address}</b></div>
            <div><span>تغليف الهدية</span><b>{order.gift_wrap ? 'نعم' : 'لا'}</b></div>
            {order.gift_wrap && order.gift_message ? (
              <div className="wide"><span>رسالة البطاقة</span><b>{order.gift_message}</b></div>
            ) : null}
            <div className="wide"><span>ملاحظات</span><b>{order.notes || 'لا توجد'}</b></div>
            <div className="wide order-admin-note">
              <span>ملاحظة داخلية (للإدارة فقط)</span>
              <textarea
                rows={2}
                maxLength={500}
                value={noteDraft}
                onChange={(e) => {
                  setNoteDraft(e.target.value);
                  if (noteMessage) setNoteMessage('');
                }}
                placeholder="ملاحظة للمتجر لا تظهر للعميلة"
              />
              <div className="order-admin-note-actions">
                <button
                  type="button"
                  className="order-view"
                  disabled={noteSaving}
                  onClick={saveAdminNote}
                >
                  {noteSaving ? 'جارٍ الحفظ...' : 'حفظ الملاحظة'}
                </button>
                {noteMessage ? (
                  <small className="order-admin-note-feedback" role="status">{noteMessage}</small>
                ) : null}
              </div>
            </div>
          </div>
          <h3>القطع</h3>
          {(order.order_items || []).map((item: any) => (
            <div className="detail-line" key={item.id}>
              <span>{item.product_name} × {formatCount(Number(item.quantity))}</span>
              <b>{formatIQD(Number(item.line_total_iqd))}</b>
            </div>
          ))}
          {Number(order.discount_iqd) > 0 && (
            <div className="detail-line">
              <span>الخصم{order.coupon_code ? ` (${order.coupon_code})` : ''}</span>
              <b>-{formatIQD(Number(order.discount_iqd))}</b>
            </div>
          )}
          {Number(order.delivery_fee_iqd) > 0 && (
            <div className="detail-line">
              <span>رسوم التوصيل</span>
              <b>{formatIQD(Number(order.delivery_fee_iqd))}</b>
            </div>
          )}
          <div className="detail-total">
            <span>الإجمالي، {labels[order.status]?.label || order.status}</span>
            <b>{formatIQD(Number(order.total_iqd))}</b>
          </div>
          <p className="detail-notify" role="status">
            {detailNotify === false
              ? 'العميلة فضّلت عدم تلقي تذكير واتساب بالحالة — الرسالة أدناه مختصرة.'
              : 'تفضيل العميلة: تذكير واتساب بحالة الطلب مفعّل.'}
          </p>
          <div className="order-print-actions">
            <button
              type="button"
              className="button outline full order-print-btn"
              onClick={() => printDocument('invoice')}
            >
              <Printer size={16} /> طباعة الفاتورة
            </button>
            <button
              type="button"
              className="button outline full order-print-btn order-label-btn"
              onClick={() => printDocument('label')}
            >
              <Printer size={16} /> طباعة ملصق الشحن
            </button>
            <button
              type="button"
              className="button outline full order-print-btn order-packing-btn"
              onClick={() => printDocument('packing')}
            >
              <Printer size={16} /> طباعة قائمة التجهيز
            </button>
          </div>
          <a
            className="button outline full order-wa-btn"
            href={waCustomerLink(detailNotify !== false)}
            target="_blank"
            rel="noreferrer"
          >
            <MessageCircle size={16} /> رسالة واتساب للعميلة
          </a>
          <h3>سجل الحالة</h3>
          <div className="history-list">
            {(order.order_status_history || [])
              .slice()
              .sort((a: any, b: any) => new Date(a.changed_at).getTime() - new Date(b.changed_at).getTime())
              .map((h: any) => (
                <div key={h.id}>
                  <span>{labels[h.new_status]?.label || h.new_status}</span>
                  <small>{new Date(h.changed_at).toLocaleString('ar-IQ')}</small>
                </div>
              ))}
          </div>
        </div>
      </div>
      {createPortal(
        <>
          <div className="invoice-print" dir="rtl">
          <header className="invoice-header">
            <div>
              <img src={invoiceLogo} alt={invoiceStoreName} />
              <h1>{invoiceStoreName}</h1>
              {invoicePhone && <p dir="ltr">{invoicePhone}</p>}
            </div>
            <div className="invoice-meta">
              <h2>فاتورة طلب</h2>
              <p>رقم الطلب: <b dir="ltr">{order.order_number}</b></p>
              <p>التاريخ: {new Date(order.created_at).toLocaleString('ar-IQ')}</p>
              <p>الحالة: {labels[order.status]?.label || order.status}</p>
            </div>
          </header>
          <section className="invoice-customer">
            <h3>بيانات العميلة</h3>
            <div className="invoice-customer-grid">
              <div><span>الاسم</span><b>{order.customer_name}</b></div>
              <div><span>الهاتف</span><b dir="ltr">{order.phone}</b></div>
              <div className="wide"><span>العنوان</span><b>{order.governorate}، {order.city}، {order.address}</b></div>
              {order.notes ? (
                <div className="wide"><span>ملاحظات</span><b>{order.notes}</b></div>
              ) : null}
            </div>
          </section>
          <section className="invoice-items">
            <h3>القطع</h3>
            <table className="invoice-table">
              <thead>
                <tr>
                  <th>القطعة</th>
                  <th>الكمية</th>
                  <th>سعر الوحدة</th>
                  <th>الإجمالي</th>
                </tr>
              </thead>
              <tbody>
                {(order.order_items || []).map((item: any) => (
                  <tr key={item.id}>
                    <td>{item.product_name}</td>
                    <td>{formatCount(Number(item.quantity))}</td>
                    <td>{formatIQD(Number(item.unit_price_iqd))}</td>
                    <td>{formatIQD(Number(item.line_total_iqd))}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </section>
          <div className="invoice-totals">
            <div><span>المجموع الفرعي</span><b>{formatIQD(Number(order.subtotal_iqd))}</b></div>
            {Number(order.discount_iqd) > 0 && (
              <div>
                <span>الخصم{order.coupon_code ? ` (${order.coupon_code})` : ''}</span>
                <b>-{formatIQD(Number(order.discount_iqd))}</b>
              </div>
            )}
            <div><span>رسوم التوصيل</span><b>{formatIQD(Number(order.delivery_fee_iqd))}</b></div>
            <div className="invoice-total"><span>الإجمالي</span><b>{formatIQD(Number(order.total_iqd))}</b></div>
          </div>
          <footer className="invoice-footer">شكراً لتسوقكم من {invoiceStoreName}.</footer>
          </div>
          <div className="shipping-label-print" dir="rtl">
            <div className="shipping-label-sheet">
              <header className="shipping-label-head">
                <div>
                  <span>ملصق شحن</span>
                  <h1>{invoiceStoreName}</h1>
                  {invoicePhone && <p dir="ltr">{invoicePhone}</p>}
                </div>
                <div className="shipping-label-order">
                  <span>رقم الطلب</span>
                  <b dir="ltr">{order.order_number}</b>
                </div>
              </header>
              <section className="shipping-label-rows">
                <div><span>المستلمة</span><b>{order.customer_name}</b></div>
                <div><span>الهاتف</span><b dir="ltr">{order.phone}</b></div>
                <div><span>المحافظة</span><b>{order.governorate}</b></div>
                <div><span>المدينة</span><b>{order.city}</b></div>
                <div className="wide"><span>العنوان الكامل</span><b>{order.address}</b></div>
                <div className="wide"><span>ملاحظات التوصيل</span><b>{order.notes || 'لا توجد ملاحظات'}</b></div>
              </section>
              <footer className="shipping-label-pay">
                <div><span>طريقة الدفع</span><b>{paymentLabel}</b></div>
                <div><span>مبلغ الدفع عند الاستلام</span><b>{formatIQD(Number(order.total_iqd))}</b></div>
              </footer>
            </div>
          </div>
          <div className="packing-slip-print" dir="rtl">
            <div className="packing-slip-sheet">
              <header className="packing-slip-head">
                <div>
                  <span>قائمة تجهيز الطلب</span>
                  <h1>{invoiceStoreName}</h1>
                </div>
                <div className="packing-slip-meta">
                  <p>رقم الطلب: <b dir="ltr">{order.order_number}</b></p>
                  <p>التاريخ: {new Date(order.created_at).toLocaleString('ar-IQ')}</p>
                </div>
              </header>
              <section className="packing-slip-customer">
                <div><span>العميلة</span><b>{order.customer_name}</b></div>
                <div><span>الهاتف</span><b dir="ltr">{order.phone}</b></div>
              </section>
              <section className="packing-slip-items">
                <h3>القطع</h3>
                <table className="packing-slip-table">
                  <thead>
                    <tr>
                      <th>القطعة</th>
                      <th>الكمية</th>
                    </tr>
                  </thead>
                  <tbody>
                    {(order.order_items || []).map((item: any) => (
                      <tr key={item.id}>
                        <td>{item.product_name}</td>
                        <td>{formatCount(Number(item.quantity))}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </section>
              {(order.gift_wrap || order.gift_message || order.notes) && (
                <section className="packing-slip-notes">
                  {order.gift_wrap ? (
                    <div><span>تغليف الهدية</span><b>نعم</b></div>
                  ) : null}
                  {order.gift_message ? (
                    <div><span>رسالة البطاقة</span><b>{order.gift_message}</b></div>
                  ) : null}
                  {order.notes ? (
                    <div><span>ملاحظات العميلة</span><b>{order.notes}</b></div>
                  ) : null}
                </section>
              )}
            </div>
          </div>
        </>,
        document.body,
      )}
    </>
  );
}

function OrderTracking({
  initialNumber,
  initialPhone,
  onClose,
  onReorder,
}: {
  initialNumber: string;
  initialPhone: string;
  onClose: () => void;
  onReorder: (items: OrderItemRef[]) => void;
}) {
  const [orderNumber, setOrderNumber] = useState(initialNumber);
  const [phone, setPhone] = useState(initialPhone);
  const [phoneError, setPhoneError] = useState('');
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);
  const [result, setResult] = useState<TrackResult | null>(null);
  const dialogRef = useRef<HTMLDivElement>(null);

  useFocusTrap(true, dialogRef, onClose, 'input:not([disabled])');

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
        order_number: tracked.order_number,
        status: tracked.status,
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
    <div className="modal-scrim" onMouseDown={onClose} role="presentation">
      <div
        className="tracking-modal"
        ref={dialogRef}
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
                {ORDER_STATUS[result.status]?.label || result.status}
              </b>
            </div>
            {result.items && result.items.length > 0 && (
              <button
                type="button"
                className="button outline full track-reorder"
                onClick={() => onReorder(result.items || [])}
              >
                <RotateCcw size={16} aria-hidden="true" /> إعادة الطلب
              </button>
            )}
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
    </div>
  );
}

function CareView({ waLink }: { waLink: (text: string) => string }) {
  return (
    <section className="policies-page care-page" aria-labelledby="care-title">
      <div className="policies-head">
        <h1 id="care-title">العناية بالفضة</h1>
      </div>
      <div className="care-grid">
        {silverCareTips.map((tip) => (
          <article className="policy-card care-card" key={tip.id}>
            <h2>{tip.title}</h2>
            <p>{tip.body}</p>
          </article>
        ))}
      </div>
      <div className="policies-contact">
        <a
          className="button dark"
          href={waLink('مرحباً AT SILVER، لدي سؤال عن العناية بالفضة.')}
          target="_blank"
          rel="noreferrer"
        >
          <MessageCircle size={17} /> تواصلي معنا
        </a>
      </div>
    </section>
  );
}

function FaqView({ waLink }: { waLink: (text: string) => string }) {
  const [openIds, setOpenIds] = useState<string[]>([]);
  const toggle = (id: string) =>
    setOpenIds((ids) => (ids.includes(id) ? ids.filter((value) => value !== id) : [...ids, id]));
  return (
    <section className="faq-page" aria-labelledby="faq-title">
      <div className="faq-head">
        <h1 id="faq-title">الأسئلة الشائعة</h1>
      </div>
      <div className="faq-list">
        {faqItems.map((item) => {
          const isOpen = openIds.includes(item.id);
          return (
            <article key={item.id} className={`faq-card ${isOpen ? 'is-open' : ''}`}>
              <h2>
                <button
                  type="button"
                  id={`faq-question-${item.id}`}
                  aria-expanded={isOpen}
                  aria-controls={`faq-answer-${item.id}`}
                  onClick={() => toggle(item.id)}
                >
                  <span>{item.question}</span>
                  <ChevronDown size={18} aria-hidden="true" />
                </button>
              </h2>
              <div
                className="faq-answer"
                id={`faq-answer-${item.id}`}
                role="region"
                aria-labelledby={`faq-question-${item.id}`}
                hidden={!isOpen}
              >
                <p>{item.answer}</p>
              </div>
            </article>
          );
        })}
      </div>
      <div className="faq-contact">
        <a
          className="button dark"
          href={waLink('مرحباً AT SILVER، لدي سؤال.')}
          target="_blank"
          rel="noreferrer"
        >
          <MessageCircle size={17} /> تواصلي معنا
        </a>
      </div>
    </section>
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
  onAddAll,
  onShop,
  waLink,
  compareIds,
  onCompare,
  ratings,
}: {
  products: Product[];
  favorites: string[];
  loading: boolean;
  onFav: (id: string) => void;
  onOpen: (product: Product) => void;
  onAdd: (product: Product) => void;
  onAddAll: () => void;
  onShop: () => void;
  waLink: (text: string) => string;
  compareIds: string[];
  onCompare: (id: string) => void;
  ratings: Map<string, RatingStat>;
}) {
  const [favQuery, setFavQuery] = useState('');
  const saved = products.filter((p) => favorites.includes(p.id));
  const isLoading = loading && !products.length;
  const q = favQuery.trim().toLowerCase();
  const visible = q
    ? saved.filter((p) => {
        const categoryName = categories.find((c) => c.id === p.category_id)?.name || '';
        return (
          p.name.toLowerCase().includes(q) ||
          p.sku.toLowerCase().includes(q) ||
          categoryName.toLowerCase().includes(q)
        );
      })
    : saved;
  const shareMessage =
    'مرحباً AT SILVER، هذه القطع المحفوظة في المفضلة:\n' +
    saved.map((p) => (pricesHiddenNow() ? `• ${p.name}` : `• ${p.name} — ${formatIQD(p.price_iqd)}`)).join('\n') +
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
          <div className="favorites-head-actions">
            <button type="button" className="button dark favorites-add-all" onClick={onAddAll}>
              <ShoppingBag size={17} aria-hidden="true" /> أضيفي المفضلة إلى الحقيبة
            </button>
            <a
              className="button outline favorites-share"
              href={waLink(shareMessage)}
              target="_blank"
              rel="noreferrer"
            >
              <MessageCircle size={17} /> مشاركة المفضلة
            </a>
          </div>
        )}
      </div>
      {!isLoading && saved.length > 0 && (
        <div className="favorites-search">
          <Search size={17} aria-hidden="true" />
          <input
            type="search"
            value={favQuery}
            onChange={(e) => setFavQuery(e.target.value)}
            placeholder="ابحثي بالاسم أو الرمز أو التصنيف"
            aria-label="البحث في المفضلة"
          />
          {favQuery && (
            <button type="button" onClick={() => setFavQuery('')} aria-label="مسح البحث">
              <X size={16} aria-hidden="true" />
            </button>
          )}
        </div>
      )}
      {isLoading ? (
        <div className="empty-state">
          <p role="status">جارٍ تحميل القطع…</p>
        </div>
      ) : saved.length ? (
        visible.length ? (
          <div className="product-grid">
            {visible.map((p) => (
              <ProductCard
                key={p.id}
                product={p}
                favorite
                compared={compareIds.includes(p.id)}
                rating={ratings.get(p.id) || null}
                onFav={() => onFav(p.id)}
                onCompare={() => onCompare(p.id)}
                onOpen={() => onOpen(p)}
                onAdd={() => onAdd(p)}
              />
            ))}
          </div>
        ) : (
          <div className="empty-state favorites-no-results">
            <p>لا توجد قطع مطابقة.</p>
            <button type="button" className="button outline" onClick={() => setFavQuery('')}>
              مسح البحث
            </button>
          </div>
        )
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

export default App;
