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
  ShieldCheck, Truck, Banknote, Bell, LogOut, Package, LayoutDashboard, Trash2,
  MessageCircle, CheckCircle2, AlertCircle, Printer, RotateCcw, Ruler,
  ArrowUp, ArrowDown, Eye,
} from 'lucide-react';
import { createPortal, flushSync } from 'react-dom';
import { categories, demoProducts, formatCount, formatIQD, governorates, isStoryImage, pieceCount, PRICE_ON_REQUEST, pricesHiddenNow, setPricesHidden, setStoreCategories, type Category, type Product } from './data';
import { faqItems } from './faqs';
import { policyTabs } from './policies';
import { silverCareTips } from './silverCare';
import { gsap, scrollToSection, scrollToTop, startSmoothScroll, willPlayIntro, withViewTransition, initScrollFx, prefersReducedMotion } from './lib/motion';
import IntroOverlay from './components/IntroOverlay';
import { supabase } from './lib/supabase';
import { initStoreVisitTracking, trackStoreEvent } from './lib/analytics';
import { compressImageFile } from './lib/images';
import { activeVariants, lineKeyFor, lineStockLimit, lineUnitPrice, type ProductVariant } from './lib/variants';
import Categories from './components/Categories';
import Footer from './components/Footer';
import Hero from './components/Hero';
import HomeBanners from './components/HomeBanners';
import InstagramFeed from './components/InstagramFeed';
import ProductCard from './components/ProductCard';
import OrderReceipt from './components/OrderReceipt';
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
const NewArrivalsView = lazy(() => import('./components/NewArrivalsView'));
const GiftFinderView = lazy(() => import('./components/GiftFinderView'));
const CustomOrderView = lazy(() => import('./components/CustomOrderView'));
const CollectionsView = lazy(() => import('./components/CollectionsView'));
import type { CollectionProductLink, StoreCollection } from './components/CollectionsView';
import type { SiteReview } from './components/ReviewsView';
import type { CartLine, CartVariant, Toast, StoreSettings, TrackResult, OrderItemRef } from './types';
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
const CUSTOM_REQUEST_STATUS: Record<string, string> = {
  new: 'جديد',
  contacted: 'تم التواصل',
  done: 'منجز',
};
type FaqEditorRow = { id: string; question: string; answer: string };
type BannerEditorRow = { id: string; image_url: string; title: string; link: string; is_active: boolean };
const bannerRowsFromSettings = (value: unknown): BannerEditorRow[] => {
  if (!Array.isArray(value)) return [];
  return value.map((raw, index) => {
    const item = raw && typeof raw === 'object' ? (raw as Record<string, unknown>) : {};
    const image =
      typeof item.image_url === 'string'
        ? item.image_url
        : typeof item.image === 'string'
          ? item.image
          : typeof item.url === 'string'
            ? item.url
            : '';
    const title =
      typeof item.title === 'string'
        ? item.title
        : typeof item.caption === 'string'
          ? item.caption
          : typeof item.subtitle === 'string'
            ? item.subtitle
            : '';
    const link = typeof item.link === 'string' ? item.link : typeof item.href === 'string' ? item.href : '';
    const active = item.is_active !== false && item.active !== false;
    return {
      id: `banner-${index}`,
      image_url: image.trim(),
      title: title.trim(),
      link: link.trim(),
      is_active: active,
    };
  });
};
const defaultFaqEditorRows = (): FaqEditorRow[] =>
  faqItems.map((item) => ({ id: item.id, question: item.question, answer: item.answer }));
const faqRowsFromSettings = (value: unknown): FaqEditorRow[] => {
  if (Array.isArray(value)) {
    const rows = value
      .map((row) => {
        const entry = row && typeof row === 'object' ? (row as { question?: unknown; answer?: unknown }) : null;
        return {
          question: typeof entry?.question === 'string' ? entry.question : '',
          answer: typeof entry?.answer === 'string' ? entry.answer : '',
        };
      })
      .filter((row) => row.question.trim() && row.answer.trim())
      .map((row, index) => ({ id: `faq-${index}`, question: row.question, answer: row.answer }));
    if (rows.length) return rows;
  }
  return defaultFaqEditorRows();
};
const imageUrl = (p: Product) => p.images?.[0] || '/products/necklace-22.jpg';

/** نغمة قصيرة مولّدة في المتصفح لتنبيه الطلبات الجديدة في لوحة الإدارة. */
function playNewOrderSound() {
  try {
    const Ctor =
      window.AudioContext ||
      (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
    if (!Ctor) return;
    const ctx = new Ctor();
    const start = ctx.currentTime;
    [880, 1175].forEach((freq, index) => {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'sine';
      osc.frequency.value = freq;
      const at = start + index * 0.18;
      gain.gain.setValueAtTime(0.0001, at);
      gain.gain.exponentialRampToValueAtTime(0.22, at + 0.02);
      gain.gain.exponentialRampToValueAtTime(0.0001, at + 0.17);
      osc.connect(gain).connect(ctx.destination);
      osc.start(at);
      osc.stop(at + 0.18);
    });
    window.setTimeout(() => {
      void ctx.close().catch(() => undefined);
    }, 900);
  } catch {
    /* الصوت غير متاح */
  }
}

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
  const [guestCartPhone, setGuestCartPhone] = useState('');
  const [guestCartSaving, setGuestCartSaving] = useState(false);
  const [guestCartToken, setGuestCartToken] = useState<string>(() => {
    try {
      return localStorage.getItem('ats-guest-cart-token') || '';
    } catch {
      return '';
    }
  });
  const [cartSyncedUser, setCartSyncedUser] = useState<string | null>(null);
  const cartMergingRef = useRef(false);
  const cartRef = useRef(cart);
  const [favorites, setFavorites] = useState<string[]>(() => JSON.parse(localStorage.getItem('ats-favs') || '[]'));
  const [cartOpen, setCartOpen] = useState(false);
  const [navOpen, setNavOpen] = useState(false);
  const [navMoreOpen, setNavMoreOpen] = useState(false);
  const [filtersOpen, setFiltersOpen] = useState(false);
  const [orderConfirmation, setOrderConfirmation] = useState('');
  const [whatsAppConfirmation, setWhatsAppConfirmation] = useState('');
  const [orderPhone, setOrderPhone] = useState('');
  const [orderDeliveryFee, setOrderDeliveryFee] = useState<number | null>(null);
  const [orderReceipt, setOrderReceipt] = useState<TrackResult | null>(null);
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
  const [newArrivalsPage, setNewArrivalsPage] = useState(location.pathname === '/new-arrivals');
  const [giftFinderPage, setGiftFinderPage] = useState(location.pathname === '/gift-finder');
  const [customOrderPage, setCustomOrderPage] = useState(location.pathname === '/custom-order');
  const [collectionsPage, setCollectionsPage] = useState(location.pathname === '/collections');
  const [storeCollections, setStoreCollections] = useState<StoreCollection[]>([]);
  const [storeCollectionProducts, setStoreCollectionProducts] = useState<CollectionProductLink[]>([]);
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
    setOrderReceipt(null);
  };

  useFocusTrap(cartOpen && !cartClosing, cartDrawerRef, closeCart);
  useFocusTrap(Boolean(orderConfirmation) && !trackingOpen, orderSuccessRef, closeOrderSuccess);

  useEffect(() => {
    setOrderReceipt(null);
    if (!orderConfirmation || !orderPhone || !supabase) return;
    let alive = true;
    supabase
      .rpc('track_order', { p_order_number: orderConfirmation, p_phone: orderPhone })
      .then(({ data }) => {
        if (alive && data) setOrderReceipt(data as TrackResult);
      });
    return () => {
      alive = false;
    };
  }, [orderConfirmation, orderPhone]);

  const removeLine = (id: string) => {
    setRemovingLineId(id);
    window.setTimeout(() => {
      setCart((lines) => lines.filter((l) => lineKeyFor(l.product.id, l.variant?.id) !== id));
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
  const availableSizes = useMemo(() => {
    const sizes = new Set<string>();
    for (const p of products) {
      if (p.size?.trim()) sizes.add(p.size.trim());
      for (const variant of activeVariants(p)) {
        const label = variant.label.trim();
        if (label && label !== 'افتراضي') sizes.add(label);
      }
    }
    return Array.from(sizes).sort((a, b) => a.localeCompare(b, 'ar-IQ', { numeric: true }));
  }, [products]);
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
          byId.set(lineKeyFor(line.product.id, line.variant?.id), { product: line.product, qty, variant: line.variant || null });
        }
        for (const row of dbRows) {
          const product = products.find((p) => p.id === row.product_id);
          if (!product) continue;
          const options = activeVariants(product);
          const variant = options.length ? options.find((v) => v.stock_quantity > 0) || options[0] : null;
          const key = lineKeyFor(product.id, variant?.id);
          const existing = byId.get(key);
          const dbQty = Math.max(1, Math.floor(Number(row.qty) || 1));
          const nextQty = existing ? Math.max(existing.qty, dbQty) : dbQty;
          const stock = variant ? variant.stock_quantity : product.stock_quantity;
          const qty = stock > 0 ? Math.min(nextQty, stock) : nextQty;
          byId.set(key, {
            product: existing?.product || product,
            qty,
            variant: variant ? toCartVariant(variant) : null,
          });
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
      const qtyByProduct = new Map<string, number>();
      for (const line of cart) {
        if (!line.product?.id) continue;
        qtyByProduct.set(
          line.product.id,
          (qtyByProduct.get(line.product.id) || 0) + Math.max(1, Math.floor(Number(line.qty) || 1)),
        );
      }
      const rows = Array.from(qtyByProduct.entries()).map(([product_id, qty]) => ({
        user_id: userId,
        product_id,
        qty,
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
      .select('*,category:categories(*),variants:product_variants(id,label,price_iqd,stock_quantity,sort_order,is_active)')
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
      .from('collections')
      .select('id,title,description,slug,cover_image_url,sort_order')
      .eq('is_active', true)
      .order('sort_order', { ascending: true })
      .then(({ data }) => {
        if (Array.isArray(data)) setStoreCollections(data as StoreCollection[]);
      });
    supabase
      .from('collection_products')
      .select('collection_id,product_id,sort_order')
      .order('sort_order', { ascending: true })
      .then(({ data }) => {
        if (Array.isArray(data)) setStoreCollectionProducts(data as CollectionProductLink[]);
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
    if (match) {
      setSelected((current) => current ?? match);
      trackStoreEvent('open_product', { productId: match.id });
    }
  }, [products]);

  // استرجاع سلّة زائرة من رابط ?cart=<token> أرسلته الإدارة عبر واتساب.
  useEffect(() => {
    if (!supabase || !products.length) return;
    const token = new URLSearchParams(window.location.search).get('cart');
    if (!token) return;
    let alive = true;
    const restore = async () => {
      try {
        const { data, error } = await supabase!.rpc('load_guest_cart', { p_token: token });
        if (!alive || error || !data) return;
        const items = Array.isArray(data.items) ? (data.items as { product_id?: string; quantity?: number }[]) : [];
        if (!items.length) return;
        setCart((lines) => {
          const byId = new Map<string, CartLine>();
          for (const line of lines) byId.set(lineKeyFor(line.product.id, line.variant?.id), line);
          for (const item of items) {
            const product = products.find((p) => p.id === item.product_id);
            if (!product || product.stock_quantity < 1) continue;
            const options = activeVariants(product);
            const variant = options.length ? options.find((v) => v.stock_quantity > 0) || options[0] : null;
            const key = lineKeyFor(product.id, variant?.id);
            const qty = Math.max(1, Math.floor(Number(item.quantity) || 1));
            const existing = byId.get(key);
            const stock = variant ? variant.stock_quantity : product.stock_quantity;
            const nextQty = Math.min(stock, (existing?.qty || 0) + qty);
            byId.set(key, {
              product: existing?.product || product,
              qty: nextQty,
              variant: variant ? toCartVariant(variant) : null,
            });
          }
          return Array.from(byId.values());
        });
        setGuestCartToken(token);
        try {
          localStorage.setItem('ats-guest-cart-token', token);
        } catch {
          /* التخزين غير متاح */
        }
        setToast({ text: 'تم استرجاع سلّتك المحفوظة.' });
      } catch {
        /* تجاهل صامت: تبقى الحقيبة المحلية كما هي */
      }
    };
    void restore();
    try {
      const url = new URL(window.location.href);
      url.searchParams.delete('cart');
      history.replaceState({}, '', `${url.pathname}${url.search}${url.hash}`);
    } catch {
      /* المتصفح لا يدعم history */
    }
    return () => {
      alive = false;
    };
  }, [products]);

  useEffect(() => startSmoothScroll(), []);

  useEffect(() => {
    if (admin) return;
    initStoreVisitTracking();
  }, [admin]);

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
      setNewArrivalsPage(location.pathname === '/new-arrivals');
      setGiftFinderPage(location.pathname === '/gift-finder');
      setCustomOrderPage(location.pathname === '/custom-order');
      setCollectionsPage(location.pathname === '/collections');
    };
    window.addEventListener('popstate', onPop);
    return () => window.removeEventListener('popstate', onPop);
  }, []);

  useEffect(() => {
    if (admin) scrollToTop();
  }, [admin]);

  useEffect(() => {
    if (admin || favPage || policiesPage || comparePage || faqPage || accountPage || trackPage || sizeGuidePage || offersPage || reviewsPage || bestSellersPage || carePage || newArrivalsPage || giftFinderPage || customOrderPage || collectionsPage || !pendingSection) return;
    const id = pendingSection;
    setPendingSection('');
    scrollToSection(id);
  }, [admin, favPage, policiesPage, comparePage, faqPage, accountPage, trackPage, sizeGuidePage, offersPage, reviewsPage, bestSellersPage, carePage, newArrivalsPage, giftFinderPage, customOrderPage, collectionsPage, pendingSection]);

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
        (sizeFilter === 'all' ||
          p.size?.trim() === sizeFilter ||
          activeVariants(p).some((variant) => variant.label.trim() === sizeFilter)) &&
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
    trackStoreEvent('open_product', { productId: product.id });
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
  const subtotal = cart.reduce((n, l) => n + lineUnitPrice(l) * l.qty, 0);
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

  const toCartVariant = (variant: ProductVariant): CartVariant => ({
    id: variant.id,
    label: variant.label,
    price_iqd: variant.price_iqd ?? null,
    stock_quantity: variant.stock_quantity,
  });

  const add = (p: Product, qty = 1, variant?: ProductVariant | null) => {
    if (storeSettings?.store_closed === true) {
      notify(
        storeSettings.store_closed_message?.trim() || 'المتجر مغلق مؤقتاً، نعود قريباً.',
        'error',
      );
      return;
    }
    const options = activeVariants(p);
    let chosen: ProductVariant | null = variant || null;
    if (options.length && !chosen) {
      const inStock = options.filter((v) => v.stock_quantity > 0);
      if (!inStock.length) {
        notify('هذه القطعة غير متوفرة حالياً.', 'error');
        return;
      }
      if (inStock.length > 1) {
        openProduct(p);
        notify('اختاري المقاس أو الخيار أولاً.');
        return;
      }
      chosen = inStock[0];
    }
    const stock = chosen ? chosen.stock_quantity : p.stock_quantity;
    if (stock < 1) {
      notify('هذه القطعة غير متوفرة حالياً.', 'error');
      return;
    }
    const cartVariant = chosen ? toCartVariant(chosen) : null;
    const key = lineKeyFor(p.id, cartVariant?.id);
    setCart((lines) => {
      const old = lines.find((l) => lineKeyFor(l.product.id, l.variant?.id) === key);
      const amount = Math.min(stock, (old?.qty || 0) + qty);
      return old
        ? lines.map((l) => (lineKeyFor(l.product.id, l.variant?.id) === key ? { ...l, qty: amount } : l))
        : [...lines, { product: p, qty: amount, variant: cartVariant }];
    });
    trackStoreEvent('add_to_cart', { productId: p.id });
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
      const variantLabel = item.variant_label ? ` (${item.variant_label})` : '';
      const name = `${product?.name || item.product_name || 'قطعة'}${variantLabel}`;
      if (!product || product.stock_quantity < 1) {
        skipped.push(name);
        continue;
      }
      const options = activeVariants(product);
      let match: ProductVariant | null = null;
      if (options.length) {
        const wanted = item.variant_label
          ? options.find((v) => v.label === item.variant_label && v.stock_quantity > 0)
          : undefined;
        const inStock = options.filter((v) => v.stock_quantity > 0);
        match = wanted || (inStock.length === 1 ? inStock[0] : null);
        if (!match) {
          skipped.push(name);
          continue;
        }
      }
      const stock = match ? match.stock_quantity : product.stock_quantity;
      const key = lineKeyFor(product.id, match?.id);
      const existing = nextLines.find((l) => lineKeyFor(l.product.id, l.variant?.id) === key);
      const available = Math.min(stock, (existing?.qty || 0) + requestedQty);
      if (existing) {
        if (available <= existing.qty) {
          skipped.push(name);
          continue;
        }
        nextLines = nextLines.map((l) =>
          lineKeyFor(l.product.id, l.variant?.id) === key ? { ...l, qty: available } : l,
        );
      } else {
        nextLines = [
          ...nextLines,
          { product, qty: available, variant: match ? toCartVariant(match) : null },
        ];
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
      const options = activeVariants(p);
      const match = options.length
        ? options.find((v) => v.stock_quantity > 0) || null
        : null;
      if (options.length && !match) {
        skipped.push(p.name);
        continue;
      }
      const stock = match ? match.stock_quantity : p.stock_quantity;
      const key = lineKeyFor(p.id, match?.id);
      const existing = nextLines.find((l) => lineKeyFor(l.product.id, l.variant?.id) === key);
      if (existing) {
        if (existing.qty >= stock) {
          skipped.push(p.name);
          continue;
        }
        nextLines = nextLines.map((l) =>
          lineKeyFor(l.product.id, l.variant?.id) === key
            ? { ...l, qty: Math.min(stock, l.qty + 1) }
            : l,
        );
      } else {
        nextLines = [...nextLines, { product: p, qty: 1, variant: match ? toCartVariant(match) : null }];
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
        ? `• ${l.product.name}${l.variant ? ` (${l.variant.label})` : ''} × ${formatCount(l.qty)}`
        : `• ${l.product.name}${l.variant ? ` (${l.variant.label})` : ''} × ${formatCount(l.qty)} — ${formatIQD(lineUnitPrice(l) * l.qty)}`,
    );
    const intro = 'مرحباً AT SILVER، هذه قطع في حقيبتي:\n';
    const link = `\n\nرابط المتجر: ${window.location.origin}/`;
    if (pricesHiddenNow()) {
      return `${intro}${lines.join('\n')}\n\nسيتم تأكيد السعر عند التواصل.${link}`;
    }
    return `${intro}${lines.join('\n')}\n\nالإجمالي التقديري: ${formatIQD(subtotal)}${link}`;
  };

  const saveGuestCart = async () => {
    if (!supabase || guestCartSaving || !cart.length) return;
    const phone = normalizeIraqiPhone(guestCartPhone);
    if (!isIraqiPhone(phone)) {
      notify('أدخلي رقم هاتف عراقي صحيح يبدأ بـ 07.', 'error');
      return;
    }
    setGuestCartSaving(true);
    try {
      const { data, error } = await supabase.rpc('save_guest_cart', {
        p_phone: phone,
        p_token: guestCartToken || null,
        p_items: cart.map((l) => ({ product_id: l.product.id, quantity: l.qty })),
      });
      if (error) throw error;
      const token = data && data.token ? String(data.token) : '';
      if (token) {
        setGuestCartToken(token);
        try {
          localStorage.setItem('ats-guest-cart-token', token);
        } catch {
          /* التخزين غير متاح */
        }
      }
      notify('تم حفظ سلّتك، ويمكننا تذكيرك لإكمال الطلب.');
    } catch (err) {
      notify(err instanceof Error ? err.message : 'تعذر حفظ السلّة. حاولي مرة أخرى.', 'error');
    } finally {
      setGuestCartSaving(false);
    }
  };

  const changeQty = (id: string, d: number) =>
    setCart((lines) =>
      lines.map((l) =>
        lineKeyFor(l.product.id, l.variant?.id) === id
          ? { ...l, qty: Math.max(1, Math.min(lineStockLimit(l), l.qty + d)) }
          : l,
      ),
    );

  const remove = (id: string) =>
    setCart((lines) => lines.filter((l) => lineKeyFor(l.product.id, l.variant?.id) !== id));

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
    if (favPage || policiesPage || comparePage || faqPage || accountPage || trackPage || sizeGuidePage || offersPage || reviewsPage || bestSellersPage || carePage || newArrivalsPage || giftFinderPage || customOrderPage || collectionsPage) {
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
          setNewArrivalsPage(false);
          setGiftFinderPage(false);
          setCustomOrderPage(false);
          setCollectionsPage(false);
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

  const openNewArrivals = () => {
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
        setOffersPage(false);
        setNewArrivalsPage(true);
      });
      if (location.pathname !== '/new-arrivals') history.pushState({}, '', '/new-arrivals');
      scrollToTop();
    });
  };

  const openGiftFinder = () => {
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
        setBestSellersPage(false);
        setNewArrivalsPage(false);
        setGiftFinderPage(true);
      });
      if (location.pathname !== '/gift-finder') history.pushState({}, '', '/gift-finder');
      scrollToTop();
    });
  };

  const openCustomOrder = () => {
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
        setBestSellersPage(false);
        setNewArrivalsPage(false);
        setGiftFinderPage(false);
        setCustomOrderPage(true);
      });
      if (location.pathname !== '/custom-order') history.pushState({}, '', '/custom-order');
      scrollToTop();
    });
  };

  const openCollections = () => {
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
        setBestSellersPage(false);
        setNewArrivalsPage(false);
        setGiftFinderPage(false);
        setCustomOrderPage(false);
        setCollectionsPage(true);
      });
      if (location.pathname !== '/collections') history.pushState({}, '', '/collections');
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
    setCustomOrderPage(false);
    setCollectionsPage(false);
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
          setCustomOrderPage(false);
          setCollectionsPage(false);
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
  const storeClosed = storeSettings?.store_closed === true;
  const storeClosedMessage =
    storeSettings?.store_closed_message?.trim() || 'المتجر مغلق مؤقتاً، نعود قريباً.';
  const storyImageCustom = storeSettings?.story_image_url?.trim() || '';
  const storyImage = storyImageCustom || '/products/necklace-24.jpg';
  const storyTitle = storeSettings?.story_title?.trim() || '';
  const storyParagraphs = (storeSettings?.story_text || '')
    .split(/\n+/)
    .map((line) => line.trim())
    .filter(Boolean);
  const heroTitle = storeSettings?.hero_title?.trim() || '';
  const heroLead = storeSettings?.hero_lead?.trim() || '';
  const heroImage = storeSettings?.hero_image_url?.trim() || '';
  const navGo = (action: () => void) => () => {
    setNavMoreOpen(false);
    setNavOpen(false);
    action();
  };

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

      {storeClosed && (
        <div className="store-closed-bar" role="status">
          <p>{storeClosedMessage}</p>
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
            <button onClick={navGo(() => jump('home'))}>الرئيسية</button>
            <button onClick={navGo(() => jump('categories'))}>التصنيفات</button>
            <button onClick={navGo(() => jump('shop'))}>القطع</button>
            <button onClick={navGo(openOffers)} aria-current={offersPage ? 'page' : undefined}>العروض</button>
            <button
              onClick={navGo(() => {
                setOnlyNew(true);
                setCategory('all');
                jump('shop');
              })}
            >
              وصل حديثاً
            </button>
            <button
              type="button"
              className="nav-more-toggle"
              aria-expanded={navMoreOpen}
              aria-controls="nav-more-menu"
              onClick={() => setNavMoreOpen((value) => !value)}
            >
              المزيد <ChevronDown size={14} aria-hidden="true" />
            </button>
            <div id="nav-more-menu" className={`nav-more-menu ${navMoreOpen ? 'is-open' : ''}`}>
              <button onClick={navGo(openCollections)} aria-current={collectionsPage ? 'page' : undefined}>
                مجموعات مختارة
              </button>
              <button onClick={navGo(openGiftFinder)} aria-current={giftFinderPage ? 'page' : undefined}>
                هدية بمناسبة
              </button>
              <button onClick={navGo(openCustomOrder)} aria-current={customOrderPage ? 'page' : undefined}>
                تصميم خاص
              </button>
              <button onClick={navGo(openFavorites)} aria-current={favPage ? 'page' : undefined}>
                المفضلة
              </button>
              <button onClick={navGo(openCompare)} aria-current={comparePage ? 'page' : undefined}>
                المقارنة
              </button>
              <button onClick={navGo(openAccount)} aria-current={accountPage ? 'page' : undefined}>
                حسابي
              </button>
              <button onClick={navGo(() => jump('story'))}>قصتنا</button>
              <button onClick={navGo(() => jump('contact'))}>تواصلي معنا</button>
              <button onClick={navGo(openAdmin)}>لوحة الإدارة</button>
            </div>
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
          <FaqView waLink={waLink} custom={storeSettings?.faq || null} />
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
            <TrackView
              onReorder={reorder}
              storeName={storeSettings?.store_name || 'AT SILVER'}
              storePhone={storeSettings?.phone || ''}
            />
          </Suspense>
        ) : carePage ? (
          <CareView waLink={waLink} />
        ) : policiesPage ? (
          <PoliciesView waLink={waLink} custom={storeSettings?.policies || null} />
        ) : comparePage ? (
          <Suspense fallback={<RouteFallback />}>
            <CompareView
              products={products}
              compareIds={compareIds}
              loading={loading}
              onRemove={removeCompare}
              onShop={() => jump('shop')}
              waLink={waLink}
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
        ) : newArrivalsPage ? (
          <Suspense fallback={<RouteFallback />}>
            <NewArrivalsView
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
        ) : giftFinderPage ? (
          <Suspense fallback={<RouteFallback />}>
            <GiftFinderView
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
        ) : customOrderPage ? (
          <Suspense fallback={<RouteFallback />}>
            <CustomOrderView
              waLink={waLink}
              storeName={storeSettings?.store_name || 'AT SILVER'}
              onShop={() => jump('shop')}
            />
          </Suspense>
        ) : collectionsPage ? (
          <Suspense fallback={<RouteFallback />}>
            <CollectionsView
              collections={storeCollections}
              links={storeCollectionProducts}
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
        ) : (
          <>
            <Hero
              onShop={() => jump('shop')}
              onCategories={() => jump('categories')}
              title={heroTitle}
              lead={heroLead}
              image={heroImage}
            />
            <HomeBanners banners={storeSettings?.homepage_banners || []} />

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
                  onAdd={(variant) => add(p, 1, variant)}
                  showDiscount
                />
              ))}
            </Reveal>
          </section>
        )}

        <section className="section shop" id="shop">
          <Reveal className="section-head shop-head">
            <div>
              <h2>القطع</h2>
              <span className="bestsellers-sub">تصفّحي التشكيلة كاملة أو اختاري تصنيفاً ومقاساً وميزانية من الفلاتر.</span>
            </div>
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
          <div className="shop-quicklinks" role="group" aria-label="اختصارات التسوق">
            <button type="button" className="shop-quicklink" onClick={openNewArrivals}>
              وصل حديثاً
            </button>
            <button type="button" className="shop-quicklink" onClick={openOffers}>
              العروض
            </button>
            <button type="button" className="shop-quicklink" onClick={openCollections}>
              مجموعات مختارة
            </button>
            <button type="button" className="shop-quicklink" onClick={openGiftFinder}>
              هدية بمناسبة
            </button>
            <button type="button" className="shop-quicklink" onClick={openCustomOrder}>
              تصميم خاص
            </button>
          </div>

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
                              onAdd={(variant) => add(p, 1, variant)}
                            />
                          ))}
                        </Reveal>
                      </div>
                    </section>
                  );
                })
              ) : filtered.length ? (
                <Reveal className="product-grid" variant="stagger">
                  {filtered.map((p, index) => (
                    <ProductCard
                      key={p.id}
                      product={p}
                      priority={index === 0}
                      favorite={favorites.includes(p.id)}
                      compared={compareIds.includes(p.id)}
                      rating={ratingStats.get(p.id) || null}
                      onFav={() => toggleFav(p.id)}
                      onCompare={() => toggleCompare(p.id)}
                      onOpen={() => openProduct(p)}
                      onAdd={(variant) => add(p, 1, variant)}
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
                  onAdd={(variant) => add(p, 1, variant)}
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
                  onAdd={(variant) => add(p, 1, variant)}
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
              src={storyImage}
              alt={storyImageCustom ? 'صورة قسم قصتنا' : 'لقطة قريبة لقلادة فضية مرصعة'}
              loading="lazy"
              width={928}
              height={1152}
              data-parallax
            />
            {!storyImageCustom && <span className="media-note">من صور مجموعة القلادات</span>}
          </Reveal>
          <Reveal className="story-copy">
            {storyTitle ? (
              <h2>{storyTitle}</h2>
            ) : (
              <h2>فضة إسترلينية<br />عيار 925</h2>
            )}
            {storyParagraphs.length ? (
              storyParagraphs.map((paragraph, index) => <p key={index}>{paragraph}</p>)
            ) : (
              <p>
                {pricesHiddenNow()
                  ? 'AT SILVER متجر عراقي للإكسسوارات الفضية بتصاميم إيطالية. نعرض لكل قطعة صورتها ووصفها وتفاصيلها، ويسعدنا إخبارك بالسعر عبر واتساب قبل الطلب.'
                  : 'AT SILVER متجر عراقي للإكسسوارات الفضية بتصاميم إيطالية. نعرض لكل قطعة صورتها ووصفها وسعرها بالدينار العراقي، ويمكنك سؤالنا عن أي تفصيل قبل الطلب.'}
              </p>
            )}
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
        openNewArrivals={openNewArrivals}
        newArrivalsPage={newArrivalsPage}
        openGiftFinder={openGiftFinder}
        giftFinderPage={giftFinderPage}
        openCustomOrder={openCustomOrder}
        customOrderPage={customOrderPage}
        openCollections={openCollections}
        collectionsPage={collectionsPage}
        openReviews={openReviews}
        reviewsPage={reviewsPage}
        openBestSellers={openBestSellers}
        bestSellersPage={bestSellersPage}
        openCare={openCare}
        carePage={carePage}
      />

      {!overlayOpen && !introPlaying && (
        <a
          className="wa-float"
          href={waLink('مرحباً AT SILVER، أود الاستفسار عن منتجاتكم.')}
          target="_blank"
          rel="noreferrer"
          aria-label="تواصلي معنا عبر واتساب"
        >
          <MessageCircle size={24} aria-hidden="true" />
        </a>
      )}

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
                  {cart.map((l) => {
                    const key = lineKeyFor(l.product.id, l.variant?.id);
                    const stockLimit = lineStockLimit(l);
                    return (
                    <div
                      className={`cart-line ${removingLineId === key ? 'is-removing' : ''}`}
                      key={key}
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
                          loading="lazy"
                          decoding="async"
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
                        {l.variant && <span className="cart-variant">{l.variant.label}</span>}
                        <span className="cart-price">{pricesHiddenNow() ? PRICE_ON_REQUEST : formatIQD(lineUnitPrice(l))}</span>
                        <div className="qty-control">
                          <button
                            aria-label="تقليل الكمية"
                            onClick={() => (l.qty === 1 ? removeLine(key) : changeQty(key, -1))}
                          >
                            <Minus size={14} />
                          </button>
                          <span key={l.qty} className="qty-pop">{formatCount(l.qty)}</span>
                          <button
                            aria-label="زيادة الكمية"
                            onClick={() => changeQty(key, 1)}
                            disabled={l.qty >= stockLimit}
                          >
                            <Plus size={14} />
                          </button>
                        </div>
                      </div>
                      <button
                        className="remove-btn"
                        aria-label={`حذف ${l.product.name} من الحقيبة`}
                        onClick={() => removeLine(key)}
                      >
                        <Trash2 size={17} />
                      </button>
                    </div>
                    );
                  })}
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
                  {storeClosed && (
                    <p className="drawer-note store-closed-note">{storeClosedMessage}</p>
                  )}
                  <button
                    className="button dark full"
                    disabled={storeClosed}
                    onClick={() => {
                      if (storeClosed) return;
                      trackStoreEvent('start_checkout');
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
                  {!cartAccountId && (
                    <div className="guest-cart-save">
                      <label htmlFor="guest-cart-phone">احفظي سلّتك برقم هاتفك لمتابعة الطلب لاحقاً</label>
                      <div className="guest-cart-row">
                        <input
                          id="guest-cart-phone"
                          type="tel"
                          inputMode="tel"
                          autoComplete="tel"
                          dir="ltr"
                          placeholder="07xxxxxxxxx"
                          value={guestCartPhone}
                          onChange={(e) => setGuestCartPhone(e.target.value)}
                        />
                        <button
                          type="button"
                          className="button outline"
                          disabled={guestCartSaving}
                          onClick={saveGuestCart}
                        >
                          {guestCartSaving ? 'جارٍ الحفظ...' : 'احفظي سلّتي'}
                        </button>
                      </div>
                    </div>
                  )}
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
                giftLine +
                `\n` +
                (pricesHiddenNow()
                  ? cart.map((l) => `• ${l.product.name}${l.variant ? ` (${l.variant.label})` : ''} × ${l.qty}`).join('\n') +
                    `\n\nسيتم تأكيد السعر عند التواصل.\nالدفع: نقداً عند الاستلام`
                  : cart.map((l) => `• ${l.product.name}${l.variant ? ` (${l.variant.label})` : ''} × ${l.qty} بسعر ${formatIQD(lineUnitPrice(l) * l.qty)}`).join('\n') +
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
                p_notes: null,
                p_items: cart.map((l) => ({
                  product_id: l.product.id,
                  quantity: l.qty,
                  variant_id: l.variant?.id || null,
                })),
                p_coupon_code: null,
                p_gift_wrap: data.giftWrap,
                p_gift_message: data.giftWrap ? data.giftMessage || null : null,
                p_payment_method: 'cod',
                p_payment_receipt_url: null,
              });
              if (error) throw error;
              const orderNumber = order?.order_number || order;
              const savedPaymentStatus =
                typeof order?.payment_status === 'string' ? order.payment_status : 'unpaid';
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
                  ? cart.map((l) => `• ${l.product.name}${l.variant ? ` (${l.variant.label})` : ''} × ${l.qty}`).join('\n')
                  : cart.map((l) => `• ${l.product.name}${l.variant ? ` (${l.variant.label})` : ''} × ${l.qty} بسعر ${formatIQD(lineUnitPrice(l) * l.qty)}`).join('\n') +
                    (savedDiscount > 0 ? `\n\nالخصم: -${formatIQD(savedDiscount)}` : '')) +
                (savedGiftWrap
                  ? `\n\nتغليف الهدية: نعم` +
                    (savedGiftMessage ? `\nرسالة البطاقة: ${savedGiftMessage}` : '')
                  : '') +
                (pricesHiddenNow()
                  ? `\n\nسيتم تأكيد السعر النهائي معك عبر واتساب.\nالدفع: ${
                      savedPaymentStatus === 'pending_transfer'
                        ? 'تحويل مسبق — بانتظار تأكيد الإيصال'
                        : 'نقداً عند الاستلام'
                    }`
                  : `\n\nالإجمالي: ${formatIQD(orderTotal)}\nالدفع: ${
                      savedPaymentStatus === 'pending_transfer'
                        ? 'تحويل مسبق — بانتظار تأكيد الإيصال'
                        : 'نقداً عند الاستلام'
                    }`);
              setCart([]);
              setCheckout(false);
              supabase
                .from('products')
                .select('*,category:categories(*),variants:product_variants(id,label,price_iqd,stock_quantity,sort_order,is_active)')
                .eq('is_active', true)
                .order('created_at', { ascending: false })
                .then(({ data: fresh }) => {
                  if (fresh) setProducts(fresh as Product[]);
                });
              setOrderPhone(data.phone);
              setOrderDeliveryFee(savedFee);
              setOrderConfirmation(String(orderNumber));
              setWhatsAppConfirmation(message);
              trackStoreEvent('place_order');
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
            {orderReceipt && (
              <OrderReceipt
                data={orderReceipt}
                storeName={storeSettings?.store_name || 'AT SILVER'}
                storePhone={storeSettings?.phone || ''}
              />
            )}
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
          storeName={storeSettings?.store_name || 'AT SILVER'}
          storePhone={storeSettings?.phone || ''}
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
  const [ordersSection, setOrdersSection] = useState<'orders' | 'returns' | 'custom'>('orders');
  const [customersSection, setCustomersSection] = useState<'customers' | 'carts' | 'reviews'>('customers');
  const [productsSection, setProductsSection] = useState<'products' | 'categories' | 'collections'>('products');
  const [inventorySection, setInventorySection] = useState<'stock' | 'alerts'>('stock');
  const [reportSection, setReportSection] = useState<'sales' | 'profit' | 'customers'>('sales');
  const [settingsSection, setSettingsSection] = useState<'store' | 'appearance' | 'content'>('store');
  const [adminNavOpen, setAdminNavOpen] = useState(false);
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
  const [lastReviewsSeen, setLastReviewsSeen] = useState<string>(() => {
    try {
      return localStorage.getItem('ats-reviews-last-seen') || '';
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
  const [guestCarts, setGuestCarts] = useState<any[]>([]);
  const [storeEvents, setStoreEvents] = useState<any[]>([]);
  const [cartProfiles, setCartProfiles] = useState<Record<string, { name: string; phone: string }>>({});
  const [customers, setCustomers] = useState<any[]>([]);
  const [movements, setMovements] = useState<any[]>([]);
  const [movementQuery, setMovementQuery] = useState('');
  const [adminCategories, setAdminCategories] = useState<any[]>([]);
  const [editingCategory, setEditingCategory] = useState<any | null>(null);
  const [activityLogs, setActivityLogs] = useState<any[]>([]);
  const [activityQuery, setActivityQuery] = useState('');
  const [activityEntity, setActivityEntity] = useState('all');
  const [customerQuery, setCustomerQuery] = useState('');
  const [returnRequests, setReturnRequests] = useState<any[]>([]);
  const [returnBusy, setReturnBusy] = useState<string | null>(null);
  const [returnFilter, setReturnFilter] = useState('all');
  const [selectedProducts, setSelectedProducts] = useState<string[]>([]);
  const [bulkBusy, setBulkBusy] = useState(false);
  const [priceDialogOpen, setPriceDialogOpen] = useState(false);
  const [priceDirection, setPriceDirection] = useState<'increase' | 'decrease'>('increase');
  const [pricePercent, setPricePercent] = useState('10');
  const [priceBusy, setPriceBusy] = useState(false);
  const [expandedCustomer, setExpandedCustomer] = useState<string | null>(null);
  const [customerDetailOrder, setCustomerDetailOrder] = useState<any | null>(null);
  const [transferOrder, setTransferOrder] = useState<any | null>(null);
  const [followUpOrder, setFollowUpOrder] = useState<any | null>(null);
  const [customerNoteDrafts, setCustomerNoteDrafts] = useState<Record<string, string>>({});
  const [customerNoteBusy, setCustomerNoteBusy] = useState<string | null>(null);
  const [duplicateBusy, setDuplicateBusy] = useState<string | null>(null);
  const [funnelRange, setFunnelRange] = useState<7 | 30>(30);
  const [stagnantRange, setStagnantRange] = useState<30 | 60>(30);
  const [compareRange, setCompareRange] = useState<7 | 30>(30);
  const [customRequests, setCustomRequests] = useState<any[]>([]);
  const [customRequestNoteDrafts, setCustomRequestNoteDrafts] = useState<Record<string, string>>({});
  const [customRequestBusy, setCustomRequestBusy] = useState<string | null>(null);
  const [heroImageDraft, setHeroImageDraft] = useState('');
  const [heroUploading, setHeroUploading] = useState(false);
  const [heroUploadError, setHeroUploadError] = useState('');
  const [faqDraft, setFaqDraft] = useState<FaqEditorRow[]>(() => defaultFaqEditorRows());
  const [bannersDraft, setBannersDraft] = useState<BannerEditorRow[]>([]);
  const [bannerUploading, setBannerUploading] = useState<string | null>(null);
  const [bannerUploadError, setBannerUploadError] = useState('');
  const [adminCollections, setAdminCollections] = useState<any[]>([]);
  const [adminCollectionProducts, setAdminCollectionProducts] = useState<CollectionProductLink[]>([]);
  const [editingCollection, setEditingCollection] = useState<any | null>(null);
  const [collectionItemsDraft, setCollectionItemsDraft] = useState<string[]>([]);
  const [collectionCoverDraft, setCollectionCoverDraft] = useState('');
  const [collectionCoverUploading, setCollectionCoverUploading] = useState(false);
  const [collectionCoverError, setCollectionCoverError] = useState('');
  const [collectionBusy, setCollectionBusy] = useState(false);
  const [collectionProductPick, setCollectionProductPick] = useState('');
  const [funnelEvents, setFunnelEvents] = useState<any[]>([]);
  const [newPassword, setNewPassword] = useState('');
  const [orderAlertsOn, setOrderAlertsOn] = useState<boolean>(() => {
    try {
      return localStorage.getItem('ats-admin-alerts') === 'on';
    } catch {
      return false;
    }
  });
  const ordersSeenRef = useRef<Set<string> | null>(null);
  const adminTitleRef = useRef<string | null>(null);
  const [confirmPassword, setConfirmPassword] = useState('');
  const [passwordSaving, setPasswordSaving] = useState(false);
  const [passwordError, setPasswordError] = useState('');
  const [editing, setEditing] = useState<Product | null>(null);
  const [productVariants, setProductVariants] = useState<any[]>([]);
  const [editingVariants, setEditingVariants] = useState<
    { id?: string; label: string; price: string; stock: string }[]
  >([]);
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
    store_closed: false,
    store_closed_message: '',
    story_title: '',
    story_text: '',
    story_image_url: '',
    faq: [],
    hero_title: '',
    hero_lead: '',
    hero_image_url: '',
    logo_url: '',
    homepage_banners: [],
  });
  const editingCategoryRef = useRef<HTMLDivElement>(null);
  const editingProductRef = useRef<HTMLDivElement>(null);
  const priceDialogRef = useRef<HTMLDivElement>(null);
  const editingCollectionRef = useRef<HTMLDivElement>(null);

  useFocusTrap(Boolean(editingCategory), editingCategoryRef, () => setEditingCategory(null), 'input:not([disabled])');
  useFocusTrap(Boolean(editingCollection), editingCollectionRef, () => setEditingCollection(null), 'input:not([disabled])');
  useFocusTrap(Boolean(editing), editingProductRef, () => setEditing(null), 'input:not([disabled])');
  useFocusTrap(Boolean(priceDialogOpen), priceDialogRef, () => setPriceDialogOpen(false), 'input:not([disabled])');

  const editingProductId = editing?.id || '';
  useEffect(() => {
    if (!editing) return;
    setEditingVariants(
      productVariants
        .filter((variant) => variant.product_id === editingProductId && variant.is_active !== false)
        .map((variant) => ({
          id: String(variant.id),
          label: String(variant.label || ''),
          price: variant.price_iqd != null ? String(variant.price_iqd) : '',
          stock: String(Math.max(0, Number(variant.stock_quantity) || 0)),
        })),
    );
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [editingProductId, productVariants]);

  const updateVariantRow = (
    index: number,
    patch: Partial<{ label: string; price: string; stock: string }>,
  ) => {
    setEditingVariants((rows) => rows.map((row, i) => (i === index ? { ...row, ...patch } : row)));
  };

  const removeVariantRow = (index: number) => {
    setEditingVariants((rows) => rows.filter((_, i) => i !== index));
  };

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
      .select('*,order_items(*,products(name,slug)),order_status_history(*)')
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
        if (data) {
          setSettings(data);
          setHeroImageDraft(String(data.hero_image_url || ''));
          setFaqDraft(faqRowsFromSettings(data.faq));
          setBannersDraft(bannerRowsFromSettings(data.homepage_banners));
        }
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
      .select('*')
      .order('created_at', { ascending: false })
      .then(({ data }) => {
        if (data) setCustomers(data);
      });
    supabase
      .from('return_requests')
      .select('*')
      .order('created_at', { ascending: false })
      .then(({ data, error }) => {
        if (!error && data) setReturnRequests(data);
      });
    supabase
      .from('collections')
      .select('*')
      .order('sort_order', { ascending: true })
      .then(({ data, error }) => {
        if (!error && data) setAdminCollections(data);
      });
    supabase
      .from('collection_products')
      .select('collection_id,product_id,sort_order')
      .order('sort_order', { ascending: true })
      .then(({ data, error }) => {
        if (!error && data) setAdminCollectionProducts(data as CollectionProductLink[]);
      });
    supabase
      .from('custom_requests')
      .select('*')
      .order('created_at', { ascending: false })
      .then(({ data, error }) => {
        if (!error && data) setCustomRequests(data);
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
    supabase
      .from('guest_carts')
      .select('id, token, phone, items, reminded_at, updated_at')
      .order('updated_at', { ascending: false })
      .then(({ data, error }) => {
        if (!error && data) setGuestCarts(data);
      });
    supabase
      .from('product_variants')
      .select('id, product_id, label, price_iqd, stock_quantity, sort_order, is_active')
      .order('sort_order', { ascending: true })
      .order('created_at', { ascending: true })
      .then(({ data, error }) => {
        if (!error && data) setProductVariants(data);
      });
    const trafficSince = new Date(Date.now() - 6 * 86400000);
    trafficSince.setHours(0, 0, 0, 0);
    supabase
      .from('store_events')
      .select('event, session_id, product_id, lcp_ms, created_at')
      .gte('created_at', trafficSince.toISOString())
      .order('created_at', { ascending: false })
      .limit(20000)
      .then(({ data, error }) => {
        if (!error && data) setStoreEvents(data);
      });
    supabase.rpc('prune_store_events').then(() => undefined, () => undefined);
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
    if (tab !== 'customers' || customersSection !== 'reviews' || !user) return;
    const now = new Date().toISOString();
    setLastReviewsSeen(now);
    try {
      localStorage.setItem('ats-reviews-last-seen', now);
    } catch {
      /* التخزين غير متاح */
    }
  }, [tab, customersSection, user]);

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

  useEffect(() => {
    if (tab !== 'reports' || !user || !supabase) return;
    let alive = true;
    const since = new Date(Date.now() - funnelRange * 86400000).toISOString();
    supabase
      .from('store_events')
      .select('event, session_id, created_at')
      .gte('created_at', since)
      .limit(50000)
      .then(({ data, error }) => {
        if (alive && !error && data) setFunnelEvents(data);
      });
    return () => {
      alive = false;
    };
  }, [tab, user, funnelRange]);

  useEffect(() => {
    const clearCatalogPrint = () => {
      if (document.body.dataset.printMode === 'catalog') delete document.body.dataset.printMode;
    };
    window.addEventListener('afterprint', clearCatalogPrint);
    return () => {
      window.removeEventListener('afterprint', clearCatalogPrint);
      if (document.body.dataset.printMode === 'catalog') delete document.body.dataset.printMode;
    };
  }, []);

  // تنبيه الطلبات الجديدة: فحص دوري كل دقيقة وتشغيل الصوت والإشعار عند وصول طلب.
  useEffect(() => {
    if (!user || !supabase) return;
    let alive = true;
    const check = async () => {
      const { data, error } = await supabase!
        .from('orders')
        .select('*,order_items(*,products(name,slug)),order_status_history(*)')
        .order('created_at', { ascending: false });
      if (!alive || error || !data) return;
      const list = data as any[];
      const known = ordersSeenRef.current;
      ordersSeenRef.current = new Set(list.map((o) => o.id));
      if (!known) return;
      const fresh = list.filter((o) => o.status === 'new' && !known.has(o.id));
      if (!fresh.length) return;
      setOrders(list);
      if (!orderAlertsOn) return;
      playNewOrderSound();
      if (typeof Notification === 'undefined' || Notification.permission !== 'granted') return;
      fresh.slice(0, 3).forEach((o) => {
        try {
          new Notification('طلب جديد', {
            body: `${o.order_number} — ${o.customer_name} — ${formatIQD(Number(o.total_iqd) || 0)}`,
            tag: `order-${o.id}`,
          });
        } catch {
          /* الإشعار غير متاح */
        }
      });
    };
    void check();
    const interval = window.setInterval(() => void check(), 60000);
    return () => {
      alive = false;
      window.clearInterval(interval);
    };
  }, [user, orderAlertsOn]);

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

  const updatePaymentStatus = (id: string, payment_status: string) => {
    setOrders((list) => list.map((x) => (x.id === id ? { ...x, payment_status } : x)));
  };

  const toggleOrderAlerts = async () => {
    const next = !orderAlertsOn;
    if (next && typeof Notification !== 'undefined' && Notification.permission === 'default') {
      try {
        await Notification.requestPermission();
      } catch {
        /* طلب الإذن غير متاح */
      }
    }
    setOrderAlertsOn(next);
    try {
      localStorage.setItem('ats-admin-alerts', next ? 'on' : 'off');
    } catch {
      /* التخزين غير متاح */
    }
    notify(next ? 'تم تشغيل تنبيه الطلبات الجديدة.' : 'تم إيقاف تنبيه الطلبات الجديدة.');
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
    const variantLabel = alert.variant_label ? ` (${alert.variant_label})` : '';
    const slug = alert.product?.slug;
    const productUrl = slug
      ? `${window.location.origin}/?product=${encodeURIComponent(slug)}`
      : `${window.location.origin}/`;
    const text = `مرحباً، القطعة «${productName}»${variantLabel} متوفرة الآن.\nرابط القطعة: ${productUrl}`;
    return `https://wa.me/${intl}?text=${encodeURIComponent(text)}`;
  };

  const transferReminderWaLink = (order: any) => {
    const digits = String(order.phone || '').replace(/\D/g, '');
    const intl = digits.startsWith('964') ? digits : `964${digits.replace(/^0/, '')}`;
    const text =
      `مرحباً ${order.customer_name}،\n` +
      `طلبك رقم ${order.order_number} في AT SILVER مسجّل بطريقة «تحويل مسبق».\n` +
      `المبلغ: ${formatIQD(Number(order.total_iqd) || 0)}\n` +
      `أرسلي صورة إيصال التحويل هنا لتأكيد الطلب. شكراً لك.`;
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
    const costValue = String(f.get('cost') || '').trim();
    const cost = costValue === '' ? null : Number(costValue);
    if (cost !== null && (!Number.isFinite(cost) || !Number.isInteger(cost) || cost < 0)) {
      notify('أدخلي تكلفة صحيحة بالدينار.', 'error');
      return;
    }
    const item = {
      name: String(f.get('name')),
      slug: String(f.get('slug') || f.get('name')).toLowerCase().replace(/[^a-z0-9\u0600-\u06ff]+/g, '-'),
      description: String(f.get('description')),
      price_iqd: Number(f.get('price')),
      cost_iqd: cost,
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
    for (const row of editingVariants) {
      const label = row.label.trim();
      if (!label) {
        notify('أدخلي اسم كل خيار أو احذفي السطر الفارغ.', 'error');
        return;
      }
      if (row.price.trim() !== '') {
        const priceValue = Number(row.price);
        if (!Number.isFinite(priceValue) || !Number.isInteger(priceValue) || priceValue < 0) {
          notify('أدخلي سعر خيار صحيحاً.', 'error');
          return;
        }
      }
      const stockValue = Number(row.stock.trim() === '' ? 0 : row.stock);
      if (!Number.isFinite(stockValue) || !Number.isInteger(stockValue) || stockValue < 0) {
        notify('أدخلي مخزون خيار صحيحاً.', 'error');
        return;
      }
    }
    const req = editing
      ? supabase!.from('products').update(item).eq('id', editing.id).select('*,category:categories(*)').single()
      : supabase!.from('products').insert(item).select('*,category:categories(*)').single();
    const { data, error } = await req;
    if (error) {
      notify(error.message, 'error');
      return;
    }
    const productId = String((data as Product).id);
    try {
      const rows = editingVariants.map((row, index) => ({
        id: row.id,
        label: row.label.trim(),
        price_iqd: row.price.trim() === '' ? null : Number(row.price),
        stock_quantity: Number(row.stock.trim() === '' ? 0 : row.stock),
        sort_order: index,
      }));
      const existingIds = productVariants
        .filter((variant) => variant.product_id === productId)
        .map((variant) => String(variant.id));
      const keepIds = rows.filter((row) => row.id).map((row) => row.id as string);
      const removed = existingIds.filter((id) => !keepIds.includes(id));
      if (removed.length) {
        const { error: deleteError } = await supabase!.from('product_variants').delete().in('id', removed);
        if (deleteError) throw deleteError;
      }
      for (const row of rows) {
        if (row.id) {
          const { error: updateError } = await supabase!
            .from('product_variants')
            .update({
              label: row.label,
              price_iqd: row.price_iqd,
              stock_quantity: row.stock_quantity,
              sort_order: row.sort_order,
              is_active: true,
              updated_at: new Date().toISOString(),
            })
            .eq('id', row.id);
          if (updateError) throw updateError;
        } else {
          const { error: insertError } = await supabase!.from('product_variants').insert({
            product_id: productId,
            label: row.label,
            price_iqd: row.price_iqd,
            stock_quantity: row.stock_quantity,
            sort_order: row.sort_order,
            is_active: true,
          });
          if (insertError) throw insertError;
        }
      }
    } catch (variantError) {
      notify(
        variantError instanceof Error ? variantError.message : 'حُفظ المنتج لكن تعذر حفظ الخيارات.',
        'error',
      );
    }
    const [{ data: refreshed }, { data: freshVariants }] = await Promise.all([
      supabase!
        .from('products')
        .select('*,category:categories(*),variants:product_variants(id,label,price_iqd,stock_quantity,sort_order,is_active)')
        .eq('id', productId)
        .single(),
      supabase!
        .from('product_variants')
        .select('id, product_id, label, price_iqd, stock_quantity, sort_order, is_active')
        .eq('product_id', productId),
    ]);
    if (freshVariants) {
      setProductVariants((list) => [
        ...list.filter((variant) => variant.product_id !== productId),
        ...freshVariants,
      ]);
    }
    const savedProduct = (refreshed as Product) || (data as Product);
    setProducts((p) => (editing ? p.map((x) => (x.id === editing.id ? savedProduct : x)) : [savedProduct, ...p]));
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

  const updateFaqRow = (id: string, patch: Partial<{ question: string; answer: string }>) =>
    setFaqDraft((rows) => rows.map((row) => (row.id === id ? { ...row, ...patch } : row)));
  const addFaqRow = () =>
    setFaqDraft((rows) => [...rows, { id: `faq-new-${Date.now()}`, question: '', answer: '' }]);
  const removeFaqRow = (id: string) =>
    setFaqDraft((rows) => rows.filter((row) => row.id !== id));
  const moveFaqRow = (id: string, direction: -1 | 1) =>
    setFaqDraft((rows) => {
      const index = rows.findIndex((row) => row.id === id);
      const target = index + direction;
      if (index < 0 || target < 0 || target >= rows.length) return rows;
      const copy = rows.slice();
      [copy[index], copy[target]] = [copy[target], copy[index]];
      return copy;
    });

  const uploadHeroImage = async (file: File) => {
    setHeroUploadError('');
    if (!supabase) {
      setHeroUploadError('رفع الصورة يحتاج إعداد Supabase.');
      return;
    }
    if (file.size > 8 * 1024 * 1024) {
      setHeroUploadError('الحد الأقصى لحجم الصورة 8 ميغابايت.');
      return;
    }
    setHeroUploading(true);
    try {
      const upload = await compressImageFile(file, 1600, 0.85);
      const path = `hero-${crypto.randomUUID()}.jpg`;
      const { error } = await supabase.storage
        .from('product-images')
        .upload(path, upload, { upsert: false, contentType: upload.type });
      if (error) throw error;
      setHeroImageDraft(supabase.storage.from('product-images').getPublicUrl(path).data.publicUrl);
    } catch (err) {
      setHeroUploadError(err instanceof Error ? err.message : 'تعذر رفع الصورة.');
    } finally {
      setHeroUploading(false);
    }
  };

  const customRequestWaLink = (request: any) => {
    const digits = String(request.phone || '').replace(/\D/g, '');
    if (!digits) return '';
    const intl = digits.startsWith('964') ? digits : `964${digits.replace(/^0/, '')}`;
    const storeName = settings.store_name || 'AT SILVER';
    const text =
      `مرحباً ${request.customer_name}،\n` +
      `بخصوص طلب التصميم الخاص الذي أرسلتِه إلى ${storeName}:\n` +
      `«${request.description}»\n` +
      `نتواصل معك لمناقشة التفاصيل. شكراً لك.`;
    return `https://wa.me/${intl}?text=${encodeURIComponent(text)}`;
  };

  const updateCustomRequestStatus = async (request: any, status: string) => {
    if (!supabase || customRequestBusy) return;
    setCustomRequestBusy(request.id);
    const { error } = await supabase
      .from('custom_requests')
      .update({ status, updated_at: new Date().toISOString() })
      .eq('id', request.id);
    setCustomRequestBusy(null);
    if (error) {
      notify('تعذر تحديث حالة طلب التصميم.', 'error');
      return;
    }
    setCustomRequests((list) =>
      list.map((row) => (row.id === request.id ? { ...row, status } : row)),
    );
    notify('تم تحديث حالة طلب التصميم.');
  };

  const saveCustomRequestNote = async (request: any) => {
    if (!supabase || customRequestBusy) return;
    const raw = customRequestNoteDrafts[request.id] ?? request.admin_note ?? '';
    const note = String(raw).trim();
    setCustomRequestBusy(request.id);
    const { error } = await supabase
      .from('custom_requests')
      .update({ admin_note: note || null, updated_at: new Date().toISOString() })
      .eq('id', request.id);
    setCustomRequestBusy(null);
    if (error) {
      notify('تعذر حفظ ملاحظة طلب التصميم.', 'error');
      return;
    }
    setCustomRequests((list) =>
      list.map((row) => (row.id === request.id ? { ...row, admin_note: note || null } : row)),
    );
    setCustomRequestNoteDrafts((drafts) => {
      const next = { ...drafts };
      delete next[request.id];
      return next;
    });
    notify('تم حفظ الملاحظة.');
  };

  const updateBannerRow = (
    id: string,
    patch: Partial<{ image_url: string; title: string; link: string; is_active: boolean }>,
  ) => setBannersDraft((rows) => rows.map((row) => (row.id === id ? { ...row, ...patch } : row)));
  const addBannerRow = () =>
    setBannersDraft((rows) => [
      ...rows,
      { id: `banner-new-${Date.now()}`, image_url: '', title: '', link: '', is_active: true },
    ]);
  const removeBannerRow = (id: string) =>
    setBannersDraft((rows) => rows.filter((row) => row.id !== id));
  const moveBannerRow = (id: string, direction: -1 | 1) =>
    setBannersDraft((rows) => {
      const index = rows.findIndex((row) => row.id === id);
      const target = index + direction;
      if (index < 0 || target < 0 || target >= rows.length) return rows;
      const copy = rows.slice();
      [copy[index], copy[target]] = [copy[target], copy[index]];
      return copy;
    });
  const uploadBannerImage = async (id: string, file: File) => {
    setBannerUploadError('');
    if (!supabase) {
      setBannerUploadError('رفع الصورة يحتاج إعداد Supabase.');
      return;
    }
    if (file.size > 8 * 1024 * 1024) {
      setBannerUploadError('الحد الأقصى لحجم الصورة 8 ميغابايت.');
      return;
    }
    setBannerUploading(id);
    try {
      const upload = await compressImageFile(file, 1600, 0.85);
      const path = `banner-${crypto.randomUUID()}.jpg`;
      const { error } = await supabase.storage
        .from('product-images')
        .upload(path, upload, { upsert: false, contentType: upload.type });
      if (error) throw error;
      const url = supabase.storage.from('product-images').getPublicUrl(path).data.publicUrl;
      updateBannerRow(id, { image_url: url });
    } catch (err) {
      setBannerUploadError(err instanceof Error ? err.message : 'تعذر رفع الصورة.');
    } finally {
      setBannerUploading(null);
    }
  };

  const openCollectionEditor = (collection?: any) => {
    setCollectionCoverError('');
    setCollectionProductPick('');
    if (collection) {
      setEditingCollection(collection);
      setCollectionCoverDraft(String(collection.cover_image_url || ''));
      setCollectionItemsDraft(
        adminCollectionProducts
          .filter((link) => link.collection_id === collection.id)
          .slice()
          .sort((a, b) => a.sort_order - b.sort_order)
          .map((link) => link.product_id),
      );
    } else {
      setEditingCollection({
        id: '',
        title: '',
        slug: '',
        description: '',
        sort_order:
          adminCollections.reduce((max, item) => Math.max(max, Number(item.sort_order) || 0), 0) + 1,
        is_active: true,
      });
      setCollectionCoverDraft('');
      setCollectionItemsDraft([]);
    }
  };
  const uploadCollectionCover = async (file: File) => {
    setCollectionCoverError('');
    if (!supabase) {
      setCollectionCoverError('رفع الصورة يحتاج إعداد Supabase.');
      return;
    }
    if (file.size > 8 * 1024 * 1024) {
      setCollectionCoverError('الحد الأقصى لحجم الصورة 8 ميغابايت.');
      return;
    }
    setCollectionCoverUploading(true);
    try {
      const upload = await compressImageFile(file, 1600, 0.85);
      const path = `collection-${crypto.randomUUID()}.jpg`;
      const { error } = await supabase.storage
        .from('product-images')
        .upload(path, upload, { upsert: false, contentType: upload.type });
      if (error) throw error;
      setCollectionCoverDraft(
        supabase.storage.from('product-images').getPublicUrl(path).data.publicUrl,
      );
    } catch (err) {
      setCollectionCoverError(err instanceof Error ? err.message : 'تعذر رفع الصورة.');
    } finally {
      setCollectionCoverUploading(false);
    }
  };
  const addCollectionProduct = () => {
    if (!collectionProductPick) return;
    setCollectionItemsDraft((list) =>
      list.includes(collectionProductPick) ? list : [...list, collectionProductPick],
    );
    setCollectionProductPick('');
  };
  const removeCollectionProduct = (productId: string) =>
    setCollectionItemsDraft((list) => list.filter((id) => id !== productId));
  const moveCollectionProduct = (productId: string, direction: -1 | 1) =>
    setCollectionItemsDraft((list) => {
      const index = list.indexOf(productId);
      const target = index + direction;
      if (index < 0 || target < 0 || target >= list.length) return list;
      const copy = list.slice();
      [copy[index], copy[target]] = [copy[target], copy[index]];
      return copy;
    });
  const saveCollection = async (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    if (!supabase || collectionBusy || !editingCollection) return;
    const f = new FormData(e.currentTarget);
    const title = String(f.get('title') || '').trim();
    const slug = String(f.get('slug') || '').trim().toLowerCase();
    const description = String(f.get('description') || '').trim();
    const sortOrder = Number(String(f.get('sort_order') || '0').trim());
    if (title.length < 1) {
      notify('أدخلي عنوان المجموعة.', 'error');
      return;
    }
    if (!isValidSlug(slug)) {
      notify('معرّف المجموعة يجب أن يكون أحرفاً إنجليزية صغيرة وأرقاماً وشرطات.', 'error');
      return;
    }
    if (!Number.isInteger(sortOrder) || sortOrder < 0 || sortOrder > 9999) {
      notify('أدخلي ترتيب عرض صحيحاً.', 'error');
      return;
    }
    setCollectionBusy(true);
    const payload = {
      title,
      slug,
      description: description || null,
      cover_image_url: collectionCoverDraft.trim() || null,
      sort_order: sortOrder,
      is_active: f.get('is_active') === 'on',
      updated_at: new Date().toISOString(),
    };
    let collectionId = String(editingCollection.id || '');
    if (collectionId) {
      const { error } = await supabase.from('collections').update(payload).eq('id', collectionId);
      if (error) {
        setCollectionBusy(false);
        notify(
          error.code === '23505'
            ? 'هذا المعرّف مستخدم لمجموعة أخرى.'
            : 'تعذر حفظ المجموعة. حاولي مرة أخرى.',
          'error',
        );
        return;
      }
    } else {
      const { data, error } = await supabase.from('collections').insert(payload).select('id').single();
      if (error || !data) {
        setCollectionBusy(false);
        notify(
          error?.code === '23505'
            ? 'هذا المعرّف مستخدم لمجموعة أخرى.'
            : 'تعذر إنشاء المجموعة. حاولي مرة أخرى.',
          'error',
        );
        return;
      }
      collectionId = String(data.id);
    }
    const { error: deleteError } = await supabase
      .from('collection_products')
      .delete()
      .eq('collection_id', collectionId);
    if (deleteError) {
      setCollectionBusy(false);
      notify('تعذر حفظ منتجات المجموعة.', 'error');
      return;
    }
    if (collectionItemsDraft.length) {
      const rows = collectionItemsDraft.map((productId, index) => ({
        collection_id: collectionId,
        product_id: productId,
        sort_order: index,
      }));
      const { error: itemsError } = await supabase.from('collection_products').insert(rows);
      if (itemsError) {
        setCollectionBusy(false);
        notify('تعذر حفظ منتجات المجموعة.', 'error');
        return;
      }
    }
    setCollectionBusy(false);
    const wasEditing = Boolean(editingCollection.id);
    if (wasEditing) {
      setAdminCollections((list) =>
        list.map((item) => (item.id === collectionId ? { ...item, ...payload } : item)),
      );
    } else {
      setAdminCollections((list) =>
        [...list, { id: collectionId, ...payload, created_at: new Date().toISOString() }].sort(
          (a, b) => (Number(a.sort_order) || 0) - (Number(b.sort_order) || 0),
        ),
      );
    }
    setAdminCollectionProducts((list) => [
      ...list.filter((link) => link.collection_id !== collectionId),
      ...collectionItemsDraft.map((productId, index) => ({
        collection_id: collectionId,
        product_id: productId,
        sort_order: index,
      })),
    ]);
    setEditingCollection(null);
    notify(wasEditing ? 'تم تحديث المجموعة.' : 'تمت إضافة المجموعة.');
  };
  const deleteCollection = async (collection: any) => {
    if (!supabase) return;
    if (!confirm(`حذف مجموعة «${collection.title}»؟`)) return;
    const { error } = await supabase.from('collections').delete().eq('id', collection.id);
    if (error) {
      notify('تعذر حذف المجموعة.', 'error');
      return;
    }
    setAdminCollections((list) => list.filter((item) => item.id !== collection.id));
    setAdminCollectionProducts((list) => list.filter((link) => link.collection_id !== collection.id));
    notify('تم حذف المجموعة.');
  };

  const saveSettings = async (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    const f = new FormData(e.currentTarget);
    if (
      faqDraft.some(
        (row) =>
          (row.question.trim() !== '' && row.answer.trim() === '') ||
          (row.question.trim() === '' && row.answer.trim() !== ''),
      )
    ) {
      notify('أكملي السؤال والجواب لكل بند في الأسئلة الشائعة.', 'error');
      return;
    }
    const faq = faqDraft
      .map((row) => ({ question: row.question.trim(), answer: row.answer.trim() }))
      .filter((row) => row.question && row.answer);
    if (bannersDraft.some((row) => !row.image_url.trim() && (row.title.trim() || row.link.trim()))) {
      notify('أضيفي صورة لكل بانر.', 'error');
      return;
    }
    const banners = bannersDraft
      .map((row) => ({
        image_url: row.image_url.trim(),
        title: row.title.trim(),
        link: row.link.trim(),
        is_active: row.is_active,
      }))
      .filter((row) => row.image_url);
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
    const policies: Record<string, string> = {};
    for (const tab of policyTabs) {
      const text = String(f.get(`policy_${tab.id}`) ?? '').trim();
      if (text) policies[tab.id] = text;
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
      transfer_accounts: String(f.get('transfer_accounts') || '').trim(),
      policies,
      announcement: String(f.get('announcement')),
      store_closed: f.get('store_closed') === 'on',
      store_closed_message: String(f.get('store_closed_message') || '').trim(),
      story_title: String(f.get('story_title') || '').trim(),
      story_text: String(f.get('story_text') || '').trim(),
      story_image_url: String(f.get('story_image_url') || '').trim(),
      faq,
      hero_title: String(f.get('hero_title') || '').trim(),
      hero_lead: String(f.get('hero_lead') || '').trim(),
      hero_image_url: String(f.get('hero_image_url') || '').trim(),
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
    setFaqDraft(faqRowsFromSettings(faq));
    setHeroImageDraft(next.hero_image_url);
    setBannersDraft(bannerRowsFromSettings(banners));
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
  const traffic = useMemo(() => {
    const start = new Date();
    start.setHours(0, 0, 0, 0);
    start.setDate(start.getDate() - 6);
    const dayKey = (date: Date) =>
      `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}-${String(date.getDate()).padStart(2, '0')}`;
    const days = Array.from({ length: 7 }, (_, index) => {
      const date = new Date(start.getTime());
      date.setDate(start.getDate() + index);
      return {
        key: dayKey(date),
        label: date.toLocaleDateString('ar-IQ', { weekday: 'short' }),
        sessions: new Set<string>(),
      };
    });
    const dayIndex = new Map(days.map((day, index) => [day.key, index]));
    const sessions = new Set<string>();
    const cartSessions = new Set<string>();
    const opensByProduct = new Map<string, number>();
    const lcpValues: number[] = [];
    let productOpens = 0;
    let pageViews = 0;
    for (const ev of storeEvents) {
      const when = new Date(ev.created_at);
      if (Number.isNaN(when.getTime()) || when.getTime() < start.getTime()) continue;
      if (ev.event === 'page_view') pageViews += 1;
      if (ev.session_id) {
        sessions.add(ev.session_id);
        const index = dayIndex.get(dayKey(when));
        if (index !== undefined) days[index].sessions.add(ev.session_id);
      }
      if (ev.event === 'open_product') {
        productOpens += 1;
        if (ev.product_id) opensByProduct.set(ev.product_id, (opensByProduct.get(ev.product_id) || 0) + 1);
      }
      if (ev.event === 'add_to_cart' && ev.session_id) cartSessions.add(ev.session_id);
      if (typeof ev.lcp_ms === 'number' && ev.lcp_ms > 0) lcpValues.push(ev.lcp_ms);
    }
    const periodOrders = orders.filter((o) => new Date(o.created_at).getTime() >= start.getTime());
    const orderedProductIds = new Set<string>();
    for (const order of periodOrders) {
      for (const item of order.order_items || []) {
        if (item.product_id) orderedProductIds.add(item.product_id);
      }
    }
    const topUnordered = Array.from(opensByProduct.entries())
      .filter(([id]) => !orderedProductIds.has(id))
      .map(([id, count]) => ({
        id,
        count,
        name: products.find((p) => p.id === id)?.name || 'قطعة',
      }))
      .sort((a, b) => b.count - a.count)
      .slice(0, 5);
    lcpValues.sort((a, b) => a - b);
    const lcpMedian = lcpValues.length ? lcpValues[Math.floor(lcpValues.length / 2)] : 0;
    const maxDayVisits = Math.max(1, ...days.map((day) => day.sessions.size));
    return {
      visits: sessions.size,
      views: pageViews,
      productOpens,
      carts: cartSessions.size,
      orders: periodOrders.length,
      conversion: sessions.size
        ? Math.round((periodOrders.length / sessions.size) * 1000) / 10
        : 0,
      days: days.map((day) => ({
        label: day.label,
        visits: day.sessions.size,
        max: maxDayVisits,
      })),
      topUnordered,
      lcpMedian,
    };
  }, [storeEvents, orders, products]);
  const funnel = useMemo(() => {
    const start = Date.now() - funnelRange * 86400000;
    const sessions = new Set<string>();
    const productSessions = new Set<string>();
    const cartSessions = new Set<string>();
    const checkoutSessions = new Set<string>();
    for (const ev of funnelEvents) {
      const time = new Date(ev.created_at).getTime();
      if (Number.isNaN(time) || time < start) continue;
      const sid = ev.session_id || '';
      if (sid) sessions.add(sid);
      if (ev.event === 'open_product' && sid) productSessions.add(sid);
      if (ev.event === 'add_to_cart' && sid) cartSessions.add(sid);
      if (ev.event === 'start_checkout' && sid) checkoutSessions.add(sid);
    }
    const periodOrders = orders.filter(
      (o) => new Date(o.created_at).getTime() >= start,
    ).length;
    const baseStages = [
      { key: 'visits', label: 'الزيارات', value: sessions.size },
      { key: 'products', label: 'فتح نافذة المنتج', value: productSessions.size },
      { key: 'carts', label: 'الإضافة إلى الحقيبة', value: cartSessions.size },
      { key: 'checkouts', label: 'بدء إتمام الطلب', value: checkoutSessions.size },
      { key: 'orders', label: 'الطلبات', value: periodOrders },
    ];
    const stages = baseStages.map((stage, index) => {
      const previous = index === 0 ? null : baseStages[index - 1].value;
      const rate =
        index === 0
          ? null
          : previous && previous > 0
            ? Math.round((stage.value / previous) * 1000) / 10
            : 0;
      return { ...stage, rate };
    });
    const visitsCount = sessions.size;
    const conversion = visitsCount
      ? Math.round((periodOrders / visitsCount) * 1000) / 10
      : 0;
    const abandon = cartSessions.size
      ? Math.max(0, Math.round((1 - periodOrders / cartSessions.size) * 1000) / 10)
      : 0;
    return { stages, conversion, abandon, hasEvents: funnelEvents.length > 0 };
  }, [funnelEvents, orders, funnelRange]);
  const totalRevenue = orderSummary.deliveredRevenue;
  const pending = orderSummary.pendingOrders;
  const completed = orderSummary.deliveredOrders;
  const hiddenReviewsCount = adminReviews.filter((r) => !r.is_visible).length;
  const newReviewsUnseen = adminReviews.filter(
    (r) =>
      !r.is_visible &&
      (!lastReviewsSeen ||
        new Date(r.created_at || 0).getTime() > new Date(lastReviewsSeen).getTime()),
  ).length;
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
  const variantSalesReport = Object.values(
    orders
      .filter((o) => o.status === 'confirmed' || o.status === 'delivered')
      .flatMap((o) => o.order_items || [])
      .reduce<
        Record<
          string,
          {
            key: string;
            name: string;
            sku: string;
            variant: string;
            quantity: number;
            sales: number;
          }
        >
      >((acc, it: any) => {
        const variant = String(it.variant_label || '').trim();
        if (!variant) return acc;
        const product = products.find((p) => p.id === it.product_id);
        const key = `${it.product_id || it.product_name || 'product'}::${variant}`;
        const row = acc[key] || {
          key,
          name: product?.name || it.product_name || it.products?.name || 'منتج',
          sku: it.sku || product?.sku || '',
          variant,
          quantity: 0,
          sales: 0,
        };
        row.quantity += Number(it.quantity) || 0;
        row.sales += Number(it.line_total_iqd) || 0;
        acc[key] = row;
        return acc;
      }, {}),
  ).sort((a, b) => b.quantity - a.quantity || b.sales - a.sales);
  const profitReport = Object.values(
    orders
      .filter((o) => o.status === 'confirmed' || o.status === 'delivered')
      .flatMap((o) => o.order_items || [])
      .reduce<
        Record<
          string,
          {
            product_id: string;
            name: string;
            sku: string;
            quantity: number;
            revenue: number;
            cost: number | null;
          }
        >
      >((acc, it: any) => {
        const product = products.find((p) => p.id === it.product_id);
        const key = it.product_id || it.sku || it.product_name || 'غير معروف';
        const row = acc[key] || {
          product_id: it.product_id || '',
          name: product?.name || it.product_name || it.products?.name || 'منتج',
          sku: it.sku || product?.sku || '',
          quantity: 0,
          revenue: 0,
          cost: null,
        };
        const qty = Number(it.quantity) || 0;
        row.quantity += qty;
        row.revenue += Number(it.line_total_iqd) || 0;
        const unitCost = product?.cost_iqd;
        if (unitCost !== null && unitCost !== undefined && Number.isFinite(Number(unitCost))) {
          row.cost = (row.cost ?? 0) + Number(unitCost) * qty;
        }
        acc[key] = row;
        return acc;
      }, {}),
  )
    .map((row) => ({
      ...row,
      profit: row.cost === null ? null : row.revenue - row.cost,
      margin:
        row.cost === null || row.revenue <= 0
          ? null
          : Math.round(((row.revenue - row.cost) / row.revenue) * 1000) / 10,
    }))
    .sort((a, b) => {
      if (a.profit === null && b.profit === null) return b.revenue - a.revenue;
      if (a.profit === null) return 1;
      if (b.profit === null) return -1;
      return b.profit - a.profit || b.revenue - a.revenue;
    });
  const monthlyProfitReport = (() => {
    const now = new Date();
    const months: { key: string; label: string }[] = [];
    for (let index = 0; index < 6; index += 1) {
      const d = new Date(now.getFullYear(), now.getMonth() - index, 1);
      const key = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`;
      months.push({
        key,
        label: index === 0 ? 'هذا الشهر' : d.toLocaleDateString('ar-IQ', { month: 'long', year: 'numeric' }),
      });
    }
    const paidOrders = orders.filter((o) => o.status === 'confirmed' || o.status === 'delivered');
    const rows = months
      .map((month) => {
        const inMonth = paidOrders.filter((o) => {
          const date = new Date(o.created_at);
          if (Number.isNaN(date.getTime())) return false;
          return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}` === month.key;
        });
        let revenue = 0;
        let cost = 0;
        let missingQty = 0;
        for (const o of inMonth) {
          for (const it of o.order_items || []) {
            const qty = Number(it.quantity) || 0;
            revenue += Number(it.line_total_iqd) || 0;
            const product = products.find((p) => p.id === it.product_id);
            const unitCost = product?.cost_iqd;
            if (unitCost !== null && unitCost !== undefined && Number.isFinite(Number(unitCost))) {
              cost += Number(unitCost) * qty;
            } else {
              missingQty += qty;
            }
          }
        }
        const profit = revenue - cost;
        return {
          key: month.key,
          label: month.label,
          orders: inMonth.length,
          revenue,
          cost,
          profit,
          margin: revenue > 0 ? Math.round((profit / revenue) * 1000) / 10 : null,
          missingQty,
        };
      })
      .filter((row) => row.orders > 0);
    const total = rows.reduce(
      (acc, row) => ({
        orders: acc.orders + row.orders,
        revenue: acc.revenue + row.revenue,
        cost: acc.cost + row.cost,
        profit: acc.profit + row.profit,
        missingQty: acc.missingQty + row.missingQty,
      }),
      { orders: 0, revenue: 0, cost: 0, profit: 0, missingQty: 0 },
    );
    return {
      rows,
      total: {
        ...total,
        margin: total.revenue > 0 ? Math.round((total.profit / total.revenue) * 1000) / 10 : null,
      },
    };
  })();
  const periodCompare = (() => {
    const day = 86400000;
    const now = Date.now();
    const currentStart = now - compareRange * day;
    const previousStart = currentStart - compareRange * day;
    const eligible = orders.filter((o) => o.status === 'confirmed' || o.status === 'delivered');
    const summarize = (from: number, to: number) => {
      const period = eligible.filter((o) => {
        const time = new Date(o.created_at).getTime();
        return Number.isFinite(time) && time >= from && time < to;
      });
      const revenue = period.reduce((sum, o) => sum + (Number(o.total_iqd) || 0), 0);
      const units = period.reduce(
        (sum, o) =>
          sum +
          (o.order_items || []).reduce(
            (lineSum: number, item: any) => lineSum + (Number(item.quantity) || 0),
            0,
          ),
        0,
      );
      return {
        orders: period.length,
        revenue,
        average: period.length ? Math.round(revenue / period.length) : 0,
        units,
      };
    };
    const current = summarize(currentStart, now);
    const previous = summarize(previousStart, currentStart);
    const rows = [
      {
        key: 'orders',
        label: 'عدد الطلبات',
        current: current.orders,
        previous: previous.orders,
        format: (value: number) => formatCount(value),
      },
      {
        key: 'revenue',
        label: 'الإيراد',
        current: current.revenue,
        previous: previous.revenue,
        format: (value: number) => formatIQD(value),
      },
      {
        key: 'average',
        label: 'متوسط قيمة الطلب',
        current: current.average,
        previous: previous.average,
        format: (value: number) => formatIQD(value),
      },
      {
        key: 'units',
        label: 'القطع المبيعة',
        current: current.units,
        previous: previous.units,
        format: (value: number) => formatCount(value),
      },
    ].map((row) => {
      const delta = row.previous > 0 ? ((row.current - row.previous) / row.previous) * 100 : null;
      return { ...row, change: delta === null ? null : Math.round(delta * 10) / 10 };
    });
    return { rows, hasData: current.orders > 0 && previous.orders > 0 };
  })();
  const stagnantReport = (() => {
    const cutoff = Date.now() - stagnantRange * 86400000;
    const lastSaleByProduct: Record<string, string> = {};
    for (const o of orders) {
      if (o.status !== 'confirmed' && o.status !== 'delivered') continue;
      const created = String(o.created_at || '');
      const time = new Date(created).getTime();
      if (Number.isNaN(time)) continue;
      for (const it of o.order_items || []) {
        const id = it.product_id;
        if (!id) continue;
        if (
          !lastSaleByProduct[id] ||
          new Date(lastSaleByProduct[id]).getTime() < time
        ) {
          lastSaleByProduct[id] = created;
        }
      }
    }
    return products
      .filter((p) => p.is_active !== false && p.stock_quantity > 0)
      .map((p) => ({ product: p, lastSale: lastSaleByProduct[p.id] || null }))
      .filter(
        ({ lastSale }) =>
          !lastSale || new Date(lastSale).getTime() < cutoff,
      )
      .map(({ product, lastSale }) => ({
        id: product.id,
        name: product.name,
        sku: product.sku,
        category:
          product.category?.name ||
          categories.find((c) => c.id === product.category_id)?.name ||
          product.category_id ||
          '—',
        stock: product.stock_quantity,
        stockCost:
          product.cost_iqd !== null &&
          product.cost_iqd !== undefined &&
          Number.isFinite(Number(product.cost_iqd))
            ? Number(product.cost_iqd) * product.stock_quantity
            : null,
        stockSale: product.price_iqd * product.stock_quantity,
        lastSale,
      }))
      .sort((a, b) => b.stockSale - a.stockSale);
  })();
  const inventoryValueRows = products
    .filter((p) => p.stock_quantity > 0)
    .map((p) => {
      const unitCost =
        p.cost_iqd !== null && p.cost_iqd !== undefined && Number.isFinite(Number(p.cost_iqd))
          ? Number(p.cost_iqd)
          : null;
      const stockCost = unitCost === null ? null : unitCost * p.stock_quantity;
      const saleValue = p.price_iqd * p.stock_quantity;
      return {
        id: p.id,
        name: p.name,
        sku: p.sku,
        category:
          p.category?.name ||
          categories.find((c) => c.id === p.category_id)?.name ||
          p.category_id ||
          '—',
        stock: p.stock_quantity,
        unitCost,
        stockCost,
        saleValue,
        possibleMargin: stockCost === null ? null : saleValue - stockCost,
      };
    })
    .sort((a, b) => b.saleValue - a.saleValue);
  const inventoryValueTotals = inventoryValueRows.reduce(
    (acc, row) => ({
      stock: acc.stock + row.stock,
      saleValue: acc.saleValue + row.saleValue,
      stockCost: acc.stockCost + (row.stockCost ?? 0),
      margin: acc.margin + (row.possibleMargin ?? 0),
      hasCost: acc.hasCost || row.stockCost !== null,
      missingCost: acc.missingCost + (row.stockCost === null ? 1 : 0),
    }),
    { stock: 0, saleValue: 0, stockCost: 0, margin: 0, hasCost: false, missingCost: 0 },
  );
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
  const pendingTransfers = orders.filter(
    (o) =>
      o.payment_method === 'transfer' &&
      o.payment_status === 'pending_transfer' &&
      (o.status === 'new' || o.status === 'confirmed'),
  );
  const lateFollowUpOrders = orders
    .filter((o) => o.status === 'confirmed' || o.status === 'shipped')
    .map((o) => {
      const history = Array.isArray(o.order_status_history) ? o.order_status_history : [];
      const lastChange = history.reduce((latest: number, entry: any) => {
        const time = new Date(entry?.changed_at || '').getTime();
        return Number.isFinite(time) && time > latest ? time : latest;
      }, 0);
      const created = new Date(o.created_at || '').getTime();
      const reference = lastChange || (Number.isFinite(created) ? created : Date.now());
      const days = Math.floor((Date.now() - reference) / 86400000);
      return { order: o, days };
    })
    .filter((row) => row.days > 3)
    .sort((a, b) => b.days - a.days);
  useEffect(() => {
    if (!user) return;
    if (adminTitleRef.current === null) adminTitleRef.current = document.title;
    const base = adminTitleRef.current;
    document.title = newUnseen > 0 ? `(${newUnseen}) ${base}` : base;
  }, [user, newUnseen]);
  useEffect(
    () => () => {
      if (adminTitleRef.current !== null) document.title = adminTitleRef.current;
    },
    [],
  );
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
  const guestCartList = useMemo(
    () =>
      guestCarts
        .map((row) => {
          const items = (Array.isArray(row.items) ? row.items : [])
            .map((item: any) => {
              const product = products.find((p) => p.id === item?.product_id);
              return {
                name: product?.name || 'قطعة',
                qty: Math.max(1, Math.floor(Number(item?.quantity) || 1)),
                price: Number(product?.price_iqd) || 0,
              };
            })
            .filter((item: { name: string }) => Boolean(item.name));
          return {
            id: String(row.id),
            token: String(row.token || ''),
            phone: String(row.phone || ''),
            items,
            total: items.reduce((sum: number, item: { price: number; qty: number }) => sum + item.price * item.qty, 0),
            remindedAt: (row.reminded_at || null) as string | null,
            updatedAt: String(row.updated_at || ''),
          };
        })
        .sort((a, b) => new Date(b.updatedAt).getTime() - new Date(a.updatedAt).getTime()),
    [guestCarts, products],
  );
  const guestCartWaLink = (cart: { phone: string; token: string; items: { name: string; qty: number }[]; total: number }) => {
    const digits = String(cart.phone || '').replace(/\D/g, '');
    const intl = digits.startsWith('964') ? digits : `964${digits.replace(/^0/, '')}`;
    const items = cart.items
      .map((item) => `• ${item.name} × ${formatCount(item.qty)}`)
      .join('\n');
    const link = `${window.location.origin}/?cart=${encodeURIComponent(cart.token)}`;
    const text =
      `مرحباً،\n` +
      `لاحظنا أن لديكِ قطعاً محفوظة في حقيبتك في AT SILVER:\n${items}\n\n` +
      `المجموع التقديري: ${formatIQD(cart.total)}\n` +
      `أكملي طلبك من هنا: ${link}`;
    return `https://wa.me/${intl}?text=${encodeURIComponent(text)}`;
  };
  const toggleGuestReminder = async (cart: { id: string; remindedAt: string | null }) => {
    if (!supabase) return;
    const next = cart.remindedAt ? null : new Date().toISOString();
    const { error } = await supabase.from('guest_carts').update({ reminded_at: next }).eq('id', cart.id);
    if (error) {
      notify('تعذر تحديث حالة التذكير.', 'error');
      return;
    }
    setGuestCarts((rows) => rows.map((row) => (row.id === cart.id ? { ...row, reminded_at: next } : row)));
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
  const exportFunnelCsv = () => {
    const csvCell = (value: unknown) => `"${String(value ?? '').replace(/"/g, '""')}"`;
    const rows = [
      ['المرحلة', 'العدد', 'نسبة الانتقال من المرحلة السابقة %'],
      ...funnel.stages.map((stage) => [
        stage.label,
        stage.value,
        stage.rate === null ? '' : stage.rate,
      ]),
      ['نسبة التحويل الإجمالية %', funnel.conversion, ''],
      ['نسبة ترك السلة %', funnel.abandon, ''],
    ];
    const csv = '\uFEFF' + rows.map((row) => row.map(csvCell).join(',')).join('\r\n');
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = `at-silver-conversion-funnel-${new Date().toISOString().slice(0, 10)}.csv`;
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
  const exportVariantSalesCsv = () => {
    const csvCell = (value: unknown) => `"${String(value ?? '').replace(/"/g, '""')}"`;
    const rows = [
      ['المنتج', 'رمز SKU', 'الخيار', 'الكمية المبيعة', 'إجمالي المبيعات'],
      ...variantSalesReport.map((row) => [
        row.name,
        row.sku,
        row.variant,
        row.quantity,
        row.sales,
      ]),
    ];
    const csv = '\uFEFF' + rows.map((row) => row.map(csvCell).join(',')).join('\r\n');
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = `at-silver-variant-sales-${new Date().toISOString().slice(0, 10)}.csv`;
    document.body.appendChild(link);
    link.click();
    link.remove();
    URL.revokeObjectURL(url);
  };
  const exportProfitCsv = () => {
    const csvCell = (value: unknown) => `"${String(value ?? '').replace(/"/g, '""')}"`;
    const rows = [
      ['المنتج', 'رمز SKU', 'الكمية المبيعة', 'الإيراد', 'التكلفة', 'الربح', 'نسبة الهامش %'],
      ...profitReport.map((row) => [
        row.name,
        row.sku,
        row.quantity,
        row.revenue,
        row.cost === null ? '' : row.cost,
        row.profit === null ? '' : row.profit,
        row.margin === null ? '' : row.margin,
      ]),
    ];
    const csv = '\uFEFF' + rows.map((row) => row.map(csvCell).join(',')).join('\r\n');
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = `at-silver-profit-margin-${new Date().toISOString().slice(0, 10)}.csv`;
    document.body.appendChild(link);
    link.click();
    link.remove();
    URL.revokeObjectURL(url);
  };
  const exportMonthlyProfitCsv = () => {
    const csvCell = (value: unknown) => `"${String(value ?? '').replace(/"/g, '""')}"`;
    const rows = [
      ['الشهر', 'عدد الطلبات', 'الإيراد', 'التكلفة', 'الربح', 'نسبة الهامش %', 'قطع بلا تكلفة'],
      ...monthlyProfitReport.rows.map((row) => [
        row.label,
        row.orders,
        row.revenue,
        row.cost,
        row.profit,
        row.margin === null ? '' : row.margin,
        row.missingQty,
      ]),
      [
        'الإجمالي',
        monthlyProfitReport.total.orders,
        monthlyProfitReport.total.revenue,
        monthlyProfitReport.total.cost,
        monthlyProfitReport.total.profit,
        monthlyProfitReport.total.margin === null ? '' : monthlyProfitReport.total.margin,
        monthlyProfitReport.total.missingQty,
      ],
    ];
    const csv = '\uFEFF' + rows.map((row) => row.map(csvCell).join(',')).join('\r\n');
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = `at-silver-monthly-profit-${new Date().toISOString().slice(0, 10)}.csv`;
    document.body.appendChild(link);
    link.click();
    link.remove();
    URL.revokeObjectURL(url);
  };
  const exportStagnantCsv = () => {
    const csvCell = (value: unknown) => `"${String(value ?? '').replace(/"/g, '""')}"`;
    const rows = [
      ['المنتج', 'رمز SKU', 'التصنيف', 'المخزون المتبقي', 'قيمة المخزون بالتكلفة', 'قيمة البيع المتوقعة', 'آخر بيع'],
      ...stagnantReport.map((row) => [
        row.name,
        row.sku,
        row.category,
        row.stock,
        row.stockCost === null ? '' : row.stockCost,
        row.stockSale,
        row.lastSale ? new Date(row.lastSale).toLocaleDateString('ar-IQ') : 'لم تُبَع بعد',
      ]),
    ];
    const csv = '\uFEFF' + rows.map((row) => row.map(csvCell).join(',')).join('\r\n');
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = `at-silver-stagnant-${new Date().toISOString().slice(0, 10)}.csv`;
    document.body.appendChild(link);
    link.click();
    link.remove();
    URL.revokeObjectURL(url);
  };
  const exportInventoryValueCsv = () => {
    const csvCell = (value: unknown) => `"${String(value ?? '').replace(/"/g, '""')}"`;
    const rows = [
      [
        'المنتج',
        'رمز SKU',
        'التصنيف',
        'المخزون المتبقي',
        'تكلفة القطعة',
        'قيمة المخزون بالتكلفة',
        'قيمة البيع المتوقعة',
        'الهامش المحتمل',
      ],
      ...inventoryValueRows.map((row) => [
        row.name,
        row.sku,
        row.category,
        row.stock,
        row.unitCost === null ? '' : row.unitCost,
        row.stockCost === null ? '' : row.stockCost,
        row.saleValue,
        row.possibleMargin === null ? '' : row.possibleMargin,
      ]),
    ];
    const csv = '\uFEFF' + rows.map((row) => row.map(csvCell).join(',')).join('\r\n');
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = `at-silver-inventory-value-${new Date().toISOString().slice(0, 10)}.csv`;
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
  const catalogSelected = shownProducts.filter((p) => selectedProducts.includes(p.id));
  const catalogProducts = catalogSelected.length ? catalogSelected : shownProducts;
  const printCatalog = () => {
    if (!catalogProducts.length) {
      notify('لا توجد منتجات لطباعتها.', 'error');
      return;
    }
    document.body.dataset.printMode = 'catalog';
    window.print();
  };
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
  const adjustedPrice = (price: number, direction: 'increase' | 'decrease', percent: number) => {
    const raw = direction === 'increase' ? price * (1 + percent / 100) : price * (1 - percent / 100);
    const rounded = Math.round(raw / 250) * 250;
    return Math.max(1000, rounded);
  };
  const priceDialogProducts = products.filter(
    (p) => selectedProducts.includes(p.id) && shownProducts.some((s) => s.id === p.id),
  );
  const parsedPricePercent = Number(pricePercent);
  const pricePercentValid =
    pricePercent.trim() !== '' &&
    Number.isInteger(parsedPricePercent) &&
    parsedPricePercent >= 1 &&
    parsedPricePercent <= 50;
  const applyBulkPriceChange = async () => {
    if (!supabase || priceBusy) return;
    if (!pricePercentValid) {
      notify('أدخلي نسبة صحيحة بين 1 و50.', 'error');
      return;
    }
    if (!priceDialogProducts.length) {
      notify('اختاري منتجاً واحداً على الأقل.', 'error');
      return;
    }
    setPriceBusy(true);
    const updates = priceDialogProducts.map((p) => ({
      id: p.id,
      price_iqd: adjustedPrice(p.price_iqd, priceDirection, parsedPricePercent),
    }));
    let failed = false;
    for (const update of updates) {
      const { error } = await supabase
        .from('products')
        .update({ price_iqd: update.price_iqd })
        .eq('id', update.id);
      if (error) {
        failed = true;
        break;
      }
    }
    setPriceBusy(false);
    if (failed) {
      notify('تعذر تعديل الأسعار، حاولي مرة أخرى.', 'error');
      return;
    }
    const newPrices = new Map(updates.map((update) => [update.id, update.price_iqd]));
    setProducts((list) =>
      list.map((p) => (newPrices.has(p.id) ? { ...p, price_iqd: newPrices.get(p.id) as number } : p)),
    );
    setSelectedProducts([]);
    setPriceDialogOpen(false);
    notify('تم تعديل أسعار المنتجات المحددة.');
  };
  const saveCustomerNote = async (customer: any) => {
    if (!supabase || customerNoteBusy) return;
    const raw = customerNoteDrafts[customer.id] ?? customer.admin_note ?? '';
    const note = String(raw).trim();
    setCustomerNoteBusy(customer.id);
    const { error } = await supabase
      .from('customers')
      .update({ admin_note: note || null })
      .eq('id', customer.id);
    setCustomerNoteBusy(null);
    if (error) {
      notify('تعذر حفظ الملاحظة.', 'error');
      return;
    }
    setCustomers((list: any[]) =>
      list.map((row) => (row.id === customer.id ? { ...row, admin_note: note || null } : row)),
    );
    setCustomerNoteDrafts((drafts) => {
      const next = { ...drafts };
      delete next[customer.id];
      return next;
    });
    notify('تم حفظ الملاحظة.');
  };
  const duplicateProduct = async (p: Product) => {
    if (!supabase || duplicateBusy) return;
    if (!window.confirm(`نسخ المنتج «${p.name}» وإنشاء نسخة غير منشورة منه؟`)) return;
    setDuplicateBusy(p.id);
    try {
      const takenSlugs = new Set(products.map((item) => item.slug));
      const takenSkus = new Set(products.map((item) => item.sku));
      const uniqueValue = (base: string, taken: Set<string>) => {
        let candidate = `${base}-copy`;
        let counter = 2;
        while (taken.has(candidate)) {
          candidate = `${base}-copy-${counter}`;
          counter += 1;
        }
        return candidate;
      };
      let inserted: any = null;
      for (let attempt = 0; attempt < 5; attempt += 1) {
        const slug = uniqueValue(p.slug || 'product', takenSlugs);
        const sku = uniqueValue(p.sku || 'SKU', takenSkus);
        takenSlugs.add(slug);
        takenSkus.add(sku);
        const { data, error } = await supabase
          .from('products')
          .insert({
            name: `${p.name} (نسخة)`,
            slug,
            description: p.description,
            price_iqd: p.price_iqd,
            compare_at_iqd: p.compare_at_iqd ?? null,
            cost_iqd: p.cost_iqd ?? null,
            category_id: p.category_id,
            images: p.images || [],
            img_pos: p.img_pos ?? null,
            img_zoom: p.img_zoom ?? null,
            weight_g: p.weight_g ?? null,
            size: p.size ?? null,
            stock_quantity: 0,
            sku,
            is_featured: false,
            is_new: false,
            is_active: false,
          })
          .select('*,category:categories(*)')
          .single();
        if (!error && data) {
          inserted = data;
          break;
        }
        if (error && error.code !== '23505') throw error;
      }
      if (!inserted) throw new Error('تعذر إنشاء نسخة من المنتج.');
      let variantsFailed = false;
      try {
        const sourceVariants = productVariants.filter(
          (variant) => variant.product_id === p.id && variant.is_active !== false,
        );
        for (let index = 0; index < sourceVariants.length; index += 1) {
          const variant = sourceVariants[index];
          const { error: variantError } = await supabase.from('product_variants').insert({
            product_id: inserted.id,
            label: variant.label,
            price_iqd: variant.price_iqd ?? null,
            stock_quantity: 0,
            sort_order: index,
            is_active: true,
          });
          if (variantError) throw variantError;
        }
      } catch {
        variantsFailed = true;
      }
      const [{ data: refreshed }, { data: freshVariants }] = await Promise.all([
        supabase
          .from('products')
          .select('*,category:categories(*),variants:product_variants(id,label,price_iqd,stock_quantity,sort_order,is_active)')
          .eq('id', inserted.id)
          .single(),
        supabase
          .from('product_variants')
          .select('id, product_id, label, price_iqd, stock_quantity, sort_order, is_active')
          .eq('product_id', inserted.id),
      ]);
      if (freshVariants) {
        setProductVariants((list) => [
          ...list.filter((variant) => variant.product_id !== inserted.id),
          ...freshVariants,
        ]);
      }
      const savedCopy = (refreshed as Product) || (inserted as Product);
      setProducts((list) => [savedCopy, ...list]);
      setEditing(savedCopy);
      notify(
        variantsFailed
          ? 'أُنشئت النسخة لكن تعذر نسخ الخيارات.'
          : 'تم إنشاء نسخة من المنتج وتفتح للتعديل.',
        variantsFailed ? 'error' : 'ok',
      );
    } catch (err) {
      notify(err instanceof Error ? err.message : 'تعذر نسخ المنتج.', 'error');
    } finally {
      setDuplicateBusy(null);
    }
  };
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
        : tab === 'collections'
          ? 'المجموعات'
        : tab === 'orders'
          ? 'الطلبات'
          : tab === 'customers'
            ? 'العملاء'
            : tab === 'inventory'
              ? 'المخزون'
              : tab === 'reviews'
                ? 'التقييمات'
                : tab === 'reports'
                ? 'التقارير'
                : tab === 'security'
                  ? 'الأمان'
                  : tab === 'activity'
                    ? 'سجل النشاط'
                  : 'الإعدادات';
  const activeOrderValue = orderSummary.activeOrderValue;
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
  const productSectionTabs = (
    <div className="account-order-filters admin-subtabs" role="group" aria-label="أقسام المنتجات">
      <button
        type="button"
        className={productsSection === 'products' ? 'is-active' : ''}
        aria-pressed={productsSection === 'products'}
        onClick={() => setProductsSection('products')}
      >
        المنتجات ({formatCount(products.length)})
      </button>
      <button
        type="button"
        className={productsSection === 'categories' ? 'is-active' : ''}
        aria-pressed={productsSection === 'categories'}
        onClick={() => setProductsSection('categories')}
      >
        التصنيفات ({formatCount(adminCategories.length)})
      </button>
      <button
        type="button"
        className={productsSection === 'collections' ? 'is-active' : ''}
        aria-pressed={productsSection === 'collections'}
        onClick={() => setProductsSection('collections')}
      >
        المجموعات ({formatCount(adminCollections.length)})
      </button>
    </div>
  );

  return (
    <div className="admin-shell">
      {adminNavOpen && (
        <button
          type="button"
          className="admin-nav-scrim"
          aria-label="إغلاق قائمة الإدارة"
          onClick={() => setAdminNavOpen(false)}
        />
      )}
      <aside id="admin-sidebar" className={`admin-sidebar ${adminNavOpen ? 'is-open' : ''}`} data-lenis-prevent>
        <div className="admin-brand">
          <span className="admin-brand-name">AT SILVER</span>
          <span className="admin-brand-sub">إدارة المتجر</span>
        </div>
        <nav
          className="admin-nav"
          aria-label="أقسام لوحة الإدارة"
          onClick={(e) => {
            if ((e.target as HTMLElement).closest('button')) setAdminNavOpen(false);
          }}
        >
          <button
            className={tab === 'overview' ? 'is-active' : ''}
            aria-current={tab === 'overview' ? 'page' : undefined}
            aria-label="نظرة عامة"
            onClick={() => setTab('overview')}
          >
            <LayoutDashboard size={18} /><span>نظرة عامة</span>
          </button>
          <button
            className={tab === 'orders' ? 'is-active' : ''}
            aria-current={tab === 'orders' ? 'page' : undefined}
            aria-label="الطلبات"
            onClick={() => {
              setOrdersSection('orders');
              setTab('orders');
            }}
          >
            <ShoppingBag size={18} /><span>الطلبات</span>
            {newUnseen > 0 && <b>{formatCount(newUnseen)}</b>}
            {pendingReturnsUnseen > 0 && (
              <b className="admin-return-badge" title="طلبات استرجاع قيد المراجعة">
                {formatCount(pendingReturnsUnseen)}
              </b>
            )}
            {pendingTransfers.length > 0 && (
              <b className="admin-return-badge" title="تحويلات بانتظار تأكيد الإيصال">
                {formatCount(pendingTransfers.length)}
              </b>
            )}
          </button>
          <button
            className={tab === 'customers' ? 'is-active' : ''}
            aria-current={tab === 'customers' ? 'page' : undefined}
            aria-label="العملاء"
            onClick={() => {
              setCustomersSection('customers');
              setTab('customers');
            }}
          >
            <Heart size={18} /><span>العملاء</span>
            {newReviewsUnseen > 0 && (
              <b className="admin-return-badge" title="تقييمات جديدة بانتظار المراجعة">
                {formatCount(newReviewsUnseen)}
              </b>
            )}
          </button>
          <button
            className={tab === 'products' ? 'is-active' : ''}
            aria-current={tab === 'products' ? 'page' : undefined}
            aria-label="المنتجات"
            onClick={() => {
              setProductsSection('products');
              setTab('products');
            }}
          >
            <Package size={18} /><span>المنتجات</span>
          </button>
          <button
            className={tab === 'inventory' ? 'is-active' : ''}
            aria-current={tab === 'inventory' ? 'page' : undefined}
            aria-label="المخزون"
            onClick={() => {
              setInventorySection('stock');
              setTab('inventory');
            }}
          >
            <Package size={18} /><span>المخزون</span>
          </button>
          <button
            className={tab === 'reports' ? 'is-active' : ''}
            aria-current={tab === 'reports' ? 'page' : undefined}
            aria-label="التقارير"
            onClick={() => {
              setReportSection('sales');
              setTab('reports');
            }}
          >
            <LayoutDashboard size={18} /><span>التقارير</span>
          </button>
          <button
            className={tab === 'settings' ? 'is-active' : ''}
            aria-current={tab === 'settings' ? 'page' : undefined}
            aria-label="الإعدادات"
            onClick={() => {
              setSettingsSection('store');
              setTab('settings');
            }}
          >
            <SlidersHorizontal size={18} /><span>الإعدادات</span>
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
          <div className="admin-top-start">
            <button
              type="button"
              className="admin-menu-toggle"
              aria-label="قائمة الإدارة"
              aria-expanded={adminNavOpen}
              aria-controls="admin-sidebar"
              onClick={() => setAdminNavOpen((value) => !value)}
            >
              <Menu size={19} />
            </button>
            <span className="admin-breadcrumb">لوحة التحكم / {tabTitle}</span>
          </div>
          <div className="admin-top-actions">
            <button
              type="button"
              className={`admin-alert-toggle ${orderAlertsOn ? 'is-on' : ''}`}
              aria-pressed={orderAlertsOn}
              title="تنبيه صوتي وإشعار متصفح عند وصول طلب جديد"
              onClick={() => void toggleOrderAlerts()}
            >
              <Bell size={15} /> {orderAlertsOn ? 'تنبيه الطلبات: مفعّل' : 'تنبيه الطلبات الجديدة'}
            </button>
            <ThemeToggle theme={theme} onToggle={onToggleTheme} />
            <span className="admin-account"><ShieldCheck size={16} /> مدير موثق</span>
          </div>
        </div>

        {tab === 'overview' && (
          <>
            <div className="admin-page-head">
              <div>
                <h1>نظرة عامة</h1>
                <p>ملخص سريع لما يحتاج انتباهك وأداء المتجر.</p>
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
                    onClick={() => {
                      setCustomersSection('reviews');
                      setTab('customers');
                    }}
                  >
                    فتح التقييمات
                  </button>
                </div>
                <div className="admin-task-row">
                  <span>طلبات إشعار عند التوفر غير المرسلة</span>
                  <b>{formatCount(pendingAlertsCount)}</b>
                  <button
                    type="button"
                    className="order-view"
                    onClick={() => {
                      setInventorySection('alerts');
                      setTab('inventory');
                    }}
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
                <div className="admin-task-row">
                  <span>طلبات تحتاج متابعة (أكثر من 3 أيام)</span>
                  <b>{formatCount(lateFollowUpOrders.length)}</b>
                  <button
                    type="button"
                    className="order-view"
                    onClick={() =>
                      document.getElementById('admin-followup-panel')?.scrollIntoView({ behavior: 'smooth' })
                    }
                  >
                    فتح القائمة
                  </button>
                </div>
              </div>
            </section>
            <section className="admin-panel" id="admin-traffic-panel">
              <div className="admin-panel-head">
                <div>
                  <h2>حركة المتجر</h2>
                  <p>زيارات آخر 7 أيام وأحداث التحويل، بمعرّف جلسة عشوائي من دون بيانات شخصية.</p>
                </div>
              </div>
              {storeEvents.length ? (
                <>
                  <div className="stats-grid">
                    <div><span>الزوار</span><b>{traffic.visits}</b><Heart size={18} /></div>
                    <div><span>المشاهدات</span><b>{traffic.views}</b><Eye size={18} /></div>
                    <div><span>فتحات المنتجات</span><b>{traffic.productOpens}</b><Package size={18} /></div>
                    <div><span>سلات أُضيفت</span><b>{traffic.carts}</b><ShoppingBag size={18} /></div>
                    <div><span>طلبات الفترة</span><b>{traffic.orders}</b><CheckCircle2 size={18} /></div>
                    <div><span>نسبة التحويل</span><b>{traffic.conversion}%</b><ArrowLeft size={18} /></div>
                  </div>
                  <div className="traffic-bars" role="img" aria-label="الزيارات اليومية لآخر سبعة أيام">
                    {traffic.days.map((day, index) => (
                      <div className="traffic-bar" key={`${day.label}-${index}`}>
                        <span style={{ height: `${Math.max(4, Math.round((day.visits / day.max) * 100))}%` }} />
                        <b>{day.visits}</b>
                        <small>{day.label}</small>
                      </div>
                    ))}
                  </div>
                  {traffic.lcpMedian > 0 && (
                    <p className="admin-empty">
                      وسط زمن أكبر عنصر ظاهر (LCP) على أجهزة الزائرات: {traffic.lcpMedian} مللي ثانية.
                    </p>
                  )}
                  {traffic.topUnordered.length > 0 && (
                    <div className="admin-task-list">
                      {traffic.topUnordered.map((item) => (
                        <div className="admin-task-row" key={item.id}>
                          <span>{item.name}</span>
                          <b>{item.count} فتحة</b>
                          <button
                            type="button"
                            className="order-view"
                            onClick={() => {
                              setProductQuery(item.name);
                              setLowStockOnly(false);
                              setTab('products');
                            }}
                          >
                            عرض في المنتجات
                          </button>
                        </div>
                      ))}
                    </div>
                  )}
                </>
              ) : (
                <p className="admin-empty">
                  تظهر هنا الزيارات بعد أول جلسة على المتجر من متصفح متصل بقاعدة البيانات.
                </p>
              )}
            </section>
            <section className="admin-panel" id="admin-transfers-panel">
              <div className="admin-panel-head">
                <div>
                  <h2>تحويلات بانتظار التأكيد</h2>
                  <p>طلبات جديدة أو مؤكدة اختارت «تحويل مسبق» ولم يُؤكَّد استلام مبلغها بعد.</p>
                </div>
                {pendingTransfers.length > 0 && (
                  <button type="button" className="button outline" onClick={() => setTab('orders')}>
                    فتح الطلبات
                  </button>
                )}
              </div>
              {pendingTransfers.length ? (
                <div className="saved-carts-list">
                  {pendingTransfers.map((order) => (
                    <div key={order.id} className="saved-cart-row">
                      <div className="saved-cart-main">
                        <b dir="ltr">{order.order_number}</b>
                        <span>{order.customer_name}</span>
                        <small>
                          {order.payment_receipt_url
                            ? 'الإيصال مرفوع — بانتظار المراجعة'
                            : 'لم يُرفع إيصال بعد'}
                        </small>
                      </div>
                      <div className="saved-cart-total">
                        <small>المبلغ</small>
                        <b>{formatIQD(Number(order.total_iqd) || 0)}</b>
                      </div>
                      <div className="saved-cart-actions">
                        <button
                          type="button"
                          className="order-view"
                          onClick={() => setTransferOrder(order)}
                        >
                          فتح الطلب
                        </button>
                        {!order.payment_receipt_url && order.phone ? (
                          <a
                            className="button outline"
                            href={transferReminderWaLink(order)}
                            target="_blank"
                            rel="noreferrer"
                          >
                            <MessageCircle size={16} /> تذكير واتساب
                          </a>
                        ) : null}
                      </div>
                    </div>
                  ))}
                </div>
              ) : (
                <p className="admin-empty">لا توجد تحويلات بانتظار التأكيد حالياً.</p>
              )}
            </section>
            {transferOrder && (
              <OrderDetailModal
                order={transferOrder}
                onClose={() => setTransferOrder(null)}
                onOrderUpdated={updateOrderNote}
                onPaymentUpdated={updatePaymentStatus}
                storeSettings={settings}
              />
            )}
            <section className="admin-panel" id="admin-followup-panel">
              <div className="admin-panel-head">
                <div>
                  <h2>طلبات تحتاج متابعة</h2>
                  <p>طلبات مؤكدة أو مشحونة مضى على آخر تغيير لحالتها أكثر من 3 أيام.</p>
                </div>
                {lateFollowUpOrders.length > 0 && (
                  <button type="button" className="button outline" onClick={() => setTab('orders')}>
                    فتح الطلبات
                  </button>
                )}
              </div>
              {lateFollowUpOrders.length ? (
                <div className="saved-carts-list">
                  {lateFollowUpOrders.map(({ order, days }) => (
                    <div key={order.id} className="saved-cart-row">
                      <div className="saved-cart-main">
                        <b dir="ltr">{order.order_number}</b>
                        <span>{order.customer_name}</span>
                        <small>
                          {ORDER_STATUS[order.status]?.label || order.status} · متأخرة منذ{' '}
                          {formatCount(days)} يوم
                        </small>
                      </div>
                      <div className="saved-cart-actions">
                        <button
                          type="button"
                          className="order-view"
                          onClick={() => setFollowUpOrder(order)}
                        >
                          فتح الطلب
                        </button>
                      </div>
                    </div>
                  ))}
                </div>
              ) : (
                <p className="admin-empty">لا توجد طلبات متأخرة حالياً.</p>
              )}
            </section>
            {followUpOrder && (
              <OrderDetailModal
                order={followUpOrder}
                onClose={() => setFollowUpOrder(null)}
                onOrderUpdated={updateOrderNote}
                onPaymentUpdated={updatePaymentStatus}
                storeSettings={settings}
              />
            )}
          </>
        )}

        {tab === 'products' && productsSection === 'products' && (
          <>
            <div className="admin-page-head">
              <div>
                <h1>المنتجات</h1>
                <p>تعديل بيانات المنتجات والمخزون.</p>
              </div>
              <div className="admin-page-actions">
                <button
                  type="button"
                  className="button outline"
                  onClick={printCatalog}
                  disabled={!catalogProducts.length}
                >
                  <Printer size={16} /> طباعة الكتالوج
                </button>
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
            {productSectionTabs}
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
                        disabled={bulkBusy}
                        onClick={() => setPriceDialogOpen(true)}
                      >
                        تعديل الأسعار بنسبة
                      </button>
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
                        {(() => {
                          const list = productVariants.filter(
                            (variant) => variant.product_id === p.id && variant.is_active !== false,
                          );
                          if (!list.length) return null;
                          const total = list.reduce(
                            (sum, variant) => sum + Math.max(0, Number(variant.stock_quantity) || 0),
                            0,
                          );
                          return (
                            <span className="admin-variant-count">
                              {list.length === 1 ? 'خيار واحد' : `${formatCount(list.length)} خيارات`} · مجموع المخزون{' '}
                              {formatCount(total)}
                            </span>
                          );
                        })()}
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
                      <button
                        type="button"
                        aria-label={`نسخ ${p.name}`}
                        disabled={duplicateBusy === p.id}
                        onClick={() => void duplicateProduct(p)}
                      >
                        {duplicateBusy === p.id ? '...' : 'نسخ'}
                      </button>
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
                <p>طلبات العملاء وطلبات الاسترجاع وطلبات التصميم الخاص.</p>
              </div>
            </div>
            <div className="account-order-filters admin-subtabs" role="group" aria-label="أقسام الطلبات">
              <button
                type="button"
                className={ordersSection === 'orders' ? 'is-active' : ''}
                aria-pressed={ordersSection === 'orders'}
                onClick={() => setOrdersSection('orders')}
              >
                الطلبات ({formatCount(orders.length)})
              </button>
              <button
                type="button"
                className={ordersSection === 'returns' ? 'is-active' : ''}
                aria-pressed={ordersSection === 'returns'}
                onClick={() => setOrdersSection('returns')}
              >
                طلبات الاسترجاع ({formatCount(returnRequests.length)})
              </button>
              <button
                type="button"
                className={ordersSection === 'custom' ? 'is-active' : ''}
                aria-pressed={ordersSection === 'custom'}
                onClick={() => setOrdersSection('custom')}
              >
                التصميم الخاص ({formatCount(customRequests.length)})
              </button>
            </div>
            {ordersSection === 'orders' && (
              <div className="admin-panel">
                <OrderTable orders={orders} onStatus={updateStatus} onOrderUpdated={updateOrderNote} onPaymentUpdated={updatePaymentStatus} storeSettings={settings} />
              </div>
            )}
            {ordersSection === 'returns' && (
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
                          {r.status === 'approved' && linkedOrder?.status === 'returned' && (
                            <span className="return-request-returned">تم استرجاع الطلب</span>
                          )}
                          {r.status === 'approved' &&
                            linkedOrder &&
                            (linkedOrder.status === 'delivered' || linkedOrder.status === 'shipped') && (
                              <button
                                type="button"
                                className="order-view"
                                disabled={returnBusy === r.id}
                                onClick={() => {
                                  if (!confirm('تعليم الطلب كمسترجع؟ سيُسجَّل الطلب مرتجعاً في التقارير.')) return;
                                  void updateStatus(linkedOrder.id, 'returned');
                                }}
                              >
                                تعليم الطلب كمسترجع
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
            )}
            {ordersSection === 'custom' && (
              <div className="admin-panel" id="admin-custom-requests-panel">
                <div className="admin-panel-head">
                  <div>
                    <h2>طلبات التصميم الخاص</h2>
                    <p>طلبات التصميم المرسلة من صفحة «تصميم خاص» مع الصورة والوصف والرد عبر واتساب.</p>
                  </div>
                </div>
                {customRequests.length ? (
                  <div className="custom-requests-list">
                    {customRequests.map((request) => (
                      <article className="custom-request-card" key={request.id}>
                        <div className="custom-request-head">
                          <div>
                            <b>{request.customer_name}</b>
                            <span dir="ltr">{request.phone}</span>
                          </div>
                          <small>{new Date(request.created_at).toLocaleString('ar-IQ')}</small>
                        </div>
                        <p className="custom-request-desc">{request.description}</p>
                        {request.budget_iqd !== null && request.budget_iqd !== undefined ? (
                          <p className="custom-request-meta">
                            الميزانية التقريبية: <b>{formatIQD(Number(request.budget_iqd))}</b>
                          </p>
                        ) : null}
                        {request.image_url ? (
                          <a
                            className="custom-request-image"
                            href={request.image_url}
                            target="_blank"
                            rel="noreferrer"
                          >
                            <img
                              src={request.image_url}
                              alt="الصورة المرجعية لطلب التصميم"
                              loading="lazy"
                              decoding="async"
                              width={120}
                              height={120}
                            />
                            <span>فتح الصورة المرجعية</span>
                          </a>
                        ) : null}
                        <div className="custom-request-controls">
                          <label className="custom-request-status">
                            <span>الحالة</span>
                            <select
                              value={request.status || 'new'}
                              disabled={customRequestBusy === request.id}
                              onChange={(e) => void updateCustomRequestStatus(request, e.target.value)}
                            >
                              <option value="new">{CUSTOM_REQUEST_STATUS.new}</option>
                              <option value="contacted">{CUSTOM_REQUEST_STATUS.contacted}</option>
                              <option value="done">{CUSTOM_REQUEST_STATUS.done}</option>
                            </select>
                          </label>
                          {request.phone ? (
                            <a
                              className="button outline"
                              href={customRequestWaLink(request)}
                              target="_blank"
                              rel="noreferrer"
                            >
                              <MessageCircle size={16} /> رد عبر واتساب
                            </a>
                          ) : null}
                        </div>
                        <div className="custom-request-note">
                          <label>
                            ملاحظة داخلية (للإدارة فقط)
                            <textarea
                              rows={2}
                              maxLength={500}
                              value={
                                customRequestNoteDrafts[request.id] ?? request.admin_note ?? ''
                              }
                              onChange={(e) =>
                                setCustomRequestNoteDrafts((drafts) => ({
                                  ...drafts,
                                  [request.id]: e.target.value,
                                }))
                              }
                              placeholder="ملاحظة للمتجر لا تظهر للعميلة"
                            />
                          </label>
                          <button
                            type="button"
                            className="order-view"
                            disabled={customRequestBusy === request.id}
                            onClick={() => void saveCustomRequestNote(request)}
                          >
                            {customRequestBusy === request.id ? 'جارٍ الحفظ...' : 'حفظ الملاحظة'}
                          </button>
                        </div>
                      </article>
                    ))}
                  </div>
                ) : (
                  <p className="admin-empty">لا توجد طلبات تصميم خاص حتى الآن.</p>
                )}
              </div>
            )}
            {customerDetailOrder && (
              <OrderDetailModal
                order={customerDetailOrder}
                onClose={() => setCustomerDetailOrder(null)}
                onOrderUpdated={updateOrderNote}
                onPaymentUpdated={updatePaymentStatus}
                storeSettings={settings}
              />
            )}
          </>
        )}

        {tab === 'products' && productsSection === 'categories' && (
          <>
            <div className="admin-page-head">
              <div>
                <h1>المنتجات</h1>
                <p>إدارة المنتجات وتصنيفاتها ومجموعاتها.</p>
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
            {productSectionTabs}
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

        {tab === 'products' && productsSection === 'collections' && (
          <>
            <div className="admin-page-head">
              <div>
                <h1>المنتجات</h1>
                <p>إدارة المنتجات وتصنيفاتها ومجموعاتها.</p>
              </div>
              <div className="admin-page-actions">
                <button type="button" className="button dark" onClick={() => openCollectionEditor()}>
                  <Plus size={17} /> إضافة مجموعة
                </button>
              </div>
            </div>
            {productSectionTabs}
            <div className="admin-panel">
              {adminCollections.length ? (
                <div className="table-scroll">
                  <table className="orders-table">
                    <thead>
                      <tr>
                        <th>الغلاف</th>
                        <th>العنوان</th>
                        <th>المعرّف</th>
                        <th>المنتجات</th>
                        <th>الترتيب</th>
                        <th>الحالة</th>
                        <th></th>
                      </tr>
                    </thead>
                    <tbody>
                      {adminCollections.map((collection) => (
                        <tr key={collection.id}>
                          <td>
                            {collection.cover_image_url ? (
                              <img
                                className="collection-admin-thumb"
                                src={collection.cover_image_url}
                                alt=""
                                loading="lazy"
                                decoding="async"
                                width={64}
                                height={48}
                              />
                            ) : (
                              '—'
                            )}
                          </td>
                          <td>{collection.title}</td>
                          <td dir="ltr">{collection.slug}</td>
                          <td>
                            {formatCount(
                              adminCollectionProducts.filter(
                                (link) => link.collection_id === collection.id,
                              ).length,
                            )}
                          </td>
                          <td>{formatCount(Number(collection.sort_order) || 0)}</td>
                          <td>{collection.is_active !== false ? 'مفعّلة' : 'مخفية'}</td>
                          <td>
                            <button
                              type="button"
                              className="order-view"
                              onClick={() => openCollectionEditor(collection)}
                            >
                              تعديل
                            </button>{' '}
                            <button
                              type="button"
                              className="delete-btn"
                              aria-label={`حذف ${collection.title}`}
                              onClick={() => void deleteCollection(collection)}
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
                <p className="admin-empty">لا توجد مجموعات بعد؛ أضيفي أول مجموعة.</p>
              )}
            </div>
          </>
        )}

        {tab === 'inventory' && (
          <>
            <div className="admin-page-head">
              <div>
                <h1>المخزون</h1>
                <p>الكميات الحالية، القطع المنخفضة والنافذة، وسجل حركات المخزون.</p>
              </div>
            </div>
            <div className="account-order-filters admin-subtabs" role="group" aria-label="أقسام المخزون">
              <button
                type="button"
                className={inventorySection === 'stock' ? 'is-active' : ''}
                aria-pressed={inventorySection === 'stock'}
                onClick={() => setInventorySection('stock')}
              >
                المخزون
              </button>
              <button
                type="button"
                className={inventorySection === 'alerts' ? 'is-active' : ''}
                aria-pressed={inventorySection === 'alerts'}
                onClick={() => setInventorySection('alerts')}
              >
                طلبات الإشعار عند التوفر ({formatCount(pendingAlertsCount)})
              </button>
            </div>
            {inventorySection === 'stock' && (
              <>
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
            {inventorySection === 'alerts' && (
              <div className="admin-panel" id="admin-alerts-panel">
                <div className="admin-panel-head">
                  <div>
                    <h2>طلبات الإشعار عند التوفر</h2>
                    <p>أرقام العميلات اللواتي طلبن إشعاراً عند توفر القطع النافدة أو خيار محدد منها.</p>
                  </div>
                </div>
                {stockAlerts.length ? (
                  <div className="stock-alert-list">
                    {stockAlerts.map((alert) => (
                      <div key={alert.id} className="stock-alert-row">
                        <div>
                          <b>
                            {alert.product?.name || 'قطعة'}
                            {alert.variant_label ? ` — ${alert.variant_label}` : ''}
                          </b>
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
              </div>
            )}
          </>
        )}

        {tab === 'customers' && (
          <>
            <div className="admin-page-head">
              <div>
                <h1>العملاء</h1>
                <p>العملاء المسجّلون وسلات التسوق المحفوظة وتقييمات القطع.</p>
              </div>
            </div>
            <div className="account-order-filters admin-subtabs" role="group" aria-label="أقسام العملاء">
              <button
                type="button"
                className={customersSection === 'customers' ? 'is-active' : ''}
                aria-pressed={customersSection === 'customers'}
                onClick={() => setCustomersSection('customers')}
              >
                العملاء ({formatCount(customerRows.length)})
              </button>
              <button
                type="button"
                className={customersSection === 'carts' ? 'is-active' : ''}
                aria-pressed={customersSection === 'carts'}
                onClick={() => setCustomersSection('carts')}
              >
                السلات ({formatCount(savedCarts.length + guestCartList.length)})
              </button>
              <button
                type="button"
                className={customersSection === 'reviews' ? 'is-active' : ''}
                aria-pressed={customersSection === 'reviews'}
                onClick={() => setCustomersSection('reviews')}
              >
                التقييمات ({formatCount(adminReviews.length)})
              </button>
            </div>
            {customersSection === 'customers' && (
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
                              <td>
                                {c.full_name}
                                {c.admin_note && String(c.admin_note).trim() ? (
                                  <small className="customer-note-preview">{String(c.admin_note).trim()}</small>
                                ) : null}
                              </td>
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
                                  <div className="customer-note-editor">
                                    <label>
                                      ملاحظة داخلية (للإدارة فقط)
                                      <textarea
                                        rows={2}
                                        value={customerNoteDrafts[c.id] ?? c.admin_note ?? ''}
                                        onChange={(e) =>
                                          setCustomerNoteDrafts((drafts) => ({
                                            ...drafts,
                                            [c.id]: e.target.value,
                                          }))
                                        }
                                        placeholder="ملاحظة تبقى ظاهرة للإدارة فقط"
                                      />
                                    </label>
                                    <button
                                      type="button"
                                      className="order-view"
                                      disabled={customerNoteBusy === c.id}
                                      onClick={() => void saveCustomerNote(c)}
                                    >
                                      {customerNoteBusy === c.id ? 'جارٍ الحفظ...' : 'حفظ الملاحظة'}
                                    </button>
                                  </div>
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
            )}
            {customersSection === 'carts' && (
              <div className="admin-panel" id="admin-carts-panel">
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
                <div className="guest-carts-block">
                  <h3>سلات الزائرات غير المسجّلات</h3>
                  {guestCartList.length ? (
                    <div className="saved-carts-list">
                      {guestCartList.map((cart) => (
                        <div key={cart.id} className="saved-cart-row">
                          <div className="saved-cart-main">
                            <b>زائرة غير مسجّلة</b>
                            <span dir="ltr">{cart.phone}</span>
                            <small>آخر تحديث: {new Date(cart.updatedAt).toLocaleString('ar-IQ')}</small>
                          </div>
                          <div className="saved-cart-items">
                            {cart.items.map((item: { name: string; qty: number }, index: number) => (
                              <span key={`${item.name}-${index}`}>
                                {item.name} × {formatCount(item.qty)}
                              </span>
                            ))}
                          </div>
                          <div className="saved-cart-total">
                            <small>المجموع التقديري</small>
                            <b>{formatIQD(cart.total)}</b>
                          </div>
                          <div className="saved-cart-actions">
                            <a
                              className="button outline"
                              href={guestCartWaLink(cart)}
                              target="_blank"
                              rel="noreferrer"
                            >
                              <MessageCircle size={16} /> مراسلة واتساب
                            </a>
                            <button
                              type="button"
                              className="order-view"
                              onClick={() => toggleGuestReminder(cart)}
                            >
                              {cart.remindedAt ? 'تم التذكير' : 'تعليم كمرسل'}
                            </button>
                          </div>
                        </div>
                      ))}
                    </div>
                  ) : (
                    <p className="admin-empty">لا توجد سلات محفوظة للزائرات بعد.</p>
                  )}
                </div>
              </div>
            )}
            {customersSection === 'reviews' && (
              <div className="admin-panel" id="admin-reviews-panel">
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
              </div>
            )}
            {customerDetailOrder && (
              <OrderDetailModal
                order={customerDetailOrder}
                onClose={() => setCustomerDetailOrder(null)}
                onOrderUpdated={updateOrderNote}
                onPaymentUpdated={updatePaymentStatus}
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
              <div><span>رسوم التوصيل المحصلة</span><b>{formatIQD(totalDeliveryCollected)}</b><Truck size={18} /></div>
            </div>
            <div className="account-order-filters admin-subtabs" role="group" aria-label="أقسام التقارير">
              <button
                type="button"
                className={reportSection === 'sales' ? 'is-active' : ''}
                aria-pressed={reportSection === 'sales'}
                onClick={() => setReportSection('sales')}
              >
                المبيعات
              </button>
              <button
                type="button"
                className={reportSection === 'profit' ? 'is-active' : ''}
                aria-pressed={reportSection === 'profit'}
                onClick={() => setReportSection('profit')}
              >
                الأرباح والمخزون
              </button>
              <button
                type="button"
                className={reportSection === 'customers' ? 'is-active' : ''}
                aria-pressed={reportSection === 'customers'}
                onClick={() => setReportSection('customers')}
              >
                العملاء والطلبات
              </button>
            </div>
            {reportSection === 'sales' && (
              <>
            <div className="admin-panel" id="admin-period-compare">
              <div className="admin-panel-head">
                <div>
                  <h2>مقارنة الفترات</h2>
                  <p>مقارنة الطلبات المؤكدة والمكتملة بالفترة السابقة المكافئة.</p>
                </div>
                <div
                  className="account-order-filters"
                  role="group"
                  aria-label="مدة مقارنة الفترات"
                >
                  <button
                    type="button"
                    className={compareRange === 7 ? 'is-active' : ''}
                    aria-pressed={compareRange === 7}
                    onClick={() => setCompareRange(7)}
                  >
                    7 أيام
                  </button>
                  <button
                    type="button"
                    className={compareRange === 30 ? 'is-active' : ''}
                    aria-pressed={compareRange === 30}
                    onClick={() => setCompareRange(30)}
                  >
                    30 يوماً
                  </button>
                </div>
              </div>
              {periodCompare.hasData ? (
                <div className="table-scroll">
                  <table className="orders-table period-compare-table">
                    <thead>
                      <tr>
                        <th>المؤشر</th>
                        <th>الفترة الحالية</th>
                        <th>الفترة السابقة</th>
                        <th>التغير</th>
                      </tr>
                    </thead>
                    <tbody>
                      {periodCompare.rows.map((row) => (
                        <tr key={row.key}>
                          <td>{row.label}</td>
                          <td><b>{row.format(row.current)}</b></td>
                          <td>{row.format(row.previous)}</td>
                          <td>
                            {row.change === null ? (
                              '—'
                            ) : (
                              <span
                                className={`metric-change ${row.change > 0 ? 'is-up' : row.change < 0 ? 'is-down' : ''}`}
                                dir="ltr"
                              >
                                {row.change > 0 ? (
                                  <ArrowUp size={14} aria-hidden="true" />
                                ) : row.change < 0 ? (
                                  <ArrowDown size={14} aria-hidden="true" />
                                ) : null}
                                {row.change > 0 ? '+' : ''}
                                {row.change}%
                              </span>
                            )}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              ) : (
                <p className="admin-empty">لا توجد طلبات كافية في إحدى الفترتين للمقارنة.</p>
              )}
            </div>
            <div className="admin-panel">
              <div className="admin-panel-head">
                <div>
                  <h2>قمع التحويل</h2>
                  <p>مراحل رحلة الزائرة من الزيارة إلى الطلب حسب أحداث المتجر.</p>
                </div>
                <div className="funnel-head-actions">
                  <div
                    className="account-order-filters"
                    role="group"
                    aria-label="فترة تقرير قمع التحويل"
                  >
                    <button
                      type="button"
                      className={funnelRange === 7 ? 'is-active' : ''}
                      aria-pressed={funnelRange === 7}
                      onClick={() => setFunnelRange(7)}
                    >
                      7 أيام
                    </button>
                    <button
                      type="button"
                      className={funnelRange === 30 ? 'is-active' : ''}
                      aria-pressed={funnelRange === 30}
                      onClick={() => setFunnelRange(30)}
                    >
                      30 يوماً
                    </button>
                  </div>
                  {funnel.hasEvents && (
                    <button type="button" className="button outline" onClick={exportFunnelCsv}>
                      تصدير التقرير
                    </button>
                  )}
                </div>
              </div>
              {funnel.hasEvents ? (
                <>
                  <div className="table-scroll">
                    <table className="orders-table funnel-table">
                      <thead>
                        <tr>
                          <th>المرحلة</th>
                          <th>العدد</th>
                          <th>الانتقال من المرحلة السابقة</th>
                        </tr>
                      </thead>
                      <tbody>
                        {funnel.stages.map((stage) => (
                          <tr key={stage.key}>
                            <td>{stage.label}</td>
                            <td>{formatCount(stage.value)}</td>
                            <td>{stage.rate === null ? '—' : `${stage.rate}%`}</td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                  <p className="admin-empty">
                    نسبة التحويل الإجمالية: {funnel.conversion}% — نسبة ترك السلة: {funnel.abandon}%
                  </p>
                </>
              ) : (
                <p className="admin-empty">تظهر مراحل القمع بعد تسجيل زيارات المتجر.</p>
              )}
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
                  <h2>مبيعات الخيارات</h2>
                  <p>الكميات والمبيعات لكل خيار (مقاس أو وزن أو لون) من الطلبات المؤكدة والمكتملة.</p>
                </div>
                {variantSalesReport.length > 0 && (
                  <button type="button" className="button outline" onClick={exportVariantSalesCsv}>
                    تصدير التقرير
                  </button>
                )}
              </div>
              {variantSalesReport.length ? (
                <div className="table-scroll">
                  <table className="orders-table">
                    <thead>
                      <tr>
                        <th>المنتج</th>
                        <th>رمز SKU</th>
                        <th>الخيار</th>
                        <th>الكمية المبيعة</th>
                        <th>إجمالي المبيعات</th>
                      </tr>
                    </thead>
                    <tbody>
                      {variantSalesReport.map((row) => (
                        <tr key={row.key}>
                          <td>{row.name}</td>
                          <td dir="ltr">{row.sku || '—'}</td>
                          <td>{row.variant}</td>
                          <td>{formatCount(row.quantity)}</td>
                          <td><b>{formatIQD(row.sales)}</b></td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              ) : (
                <p className="admin-empty">لا توجد مبيعات بخيارات في الطلبات المؤكدة والمكتملة بعد.</p>
              )}
            </div>
            <div className="admin-panel">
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
            </div>
              </>
            )}
            {reportSection === 'profit' && (
              <>
            <div className="admin-panel">
              <div className="admin-panel-head">
                <div>
                  <h2>هامش الربح حسب المنتج</h2>
                  <p>الإيراد والتكلفة والربح لكل منتج من الطلبات المؤكدة والمكتملة بعد إدخال تكلفة القطع.</p>
                </div>
                {profitReport.length > 0 && (
                  <button type="button" className="button outline" onClick={exportProfitCsv}>
                    تصدير التقرير
                  </button>
                )}
              </div>
              {profitReport.length ? (
                <div className="table-scroll">
                  <table className="orders-table">
                    <thead>
                      <tr>
                        <th>المنتج</th>
                        <th>رمز SKU</th>
                        <th>الكمية المبيعة</th>
                        <th>الإيراد</th>
                        <th>التكلفة</th>
                        <th>الربح</th>
                        <th>نسبة الهامش</th>
                      </tr>
                    </thead>
                    <tbody>
                      {profitReport.map((row) => (
                        <tr key={row.product_id || row.sku || row.name}>
                          <td>{row.name}</td>
                          <td dir="ltr">{row.sku || '—'}</td>
                          <td>{formatCount(row.quantity)}</td>
                          <td>{formatIQD(row.revenue)}</td>
                          <td>{row.cost === null ? 'بلا تكلفة' : formatIQD(row.cost)}</td>
                          <td><b>{row.profit === null ? '—' : formatIQD(row.profit)}</b></td>
                          <td>{row.margin === null ? '—' : `${row.margin}%`}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              ) : (
                <p className="admin-empty">تظهر هوامش الربح بعد تسجيل الطلبات المؤكدة والمكتملة.</p>
              )}
            </div>
            <div className="admin-panel">
              <div className="admin-panel-head">
                <div>
                  <h2>الربح حسب الشهر</h2>
                  <p>الإيراد والتكلفة والربح لكل شهر من الطلبات المؤكدة والمكتملة خلال آخر ستة أشهر.</p>
                </div>
                {monthlyProfitReport.rows.length > 0 && (
                  <button type="button" className="button outline" onClick={exportMonthlyProfitCsv}>
                    تصدير التقرير
                  </button>
                )}
              </div>
              {monthlyProfitReport.rows.length ? (
                <>
                  <div className="table-scroll">
                    <table className="orders-table">
                      <thead>
                        <tr>
                          <th>الشهر</th>
                          <th>عدد الطلبات</th>
                          <th>الإيراد</th>
                          <th>التكلفة</th>
                          <th>الربح</th>
                          <th>نسبة الهامش</th>
                        </tr>
                      </thead>
                      <tbody>
                        {monthlyProfitReport.rows.map((row) => (
                          <tr key={row.key}>
                            <td>{row.label}</td>
                            <td>{formatCount(row.orders)}</td>
                            <td>{formatIQD(row.revenue)}</td>
                            <td>{formatIQD(row.cost)}</td>
                            <td>
                              <b>{formatIQD(row.profit)}</b>
                              {row.missingQty > 0 && (
                                <span className="profit-estimate" title="يشمل قطعاً بلا تكلفة">*</span>
                              )}
                            </td>
                            <td>{row.margin === null ? '—' : `${row.margin}%`}</td>
                          </tr>
                        ))}
                        <tr className="profit-total-row">
                          <td><b>الإجمالي</b></td>
                          <td>{formatCount(monthlyProfitReport.total.orders)}</td>
                          <td>{formatIQD(monthlyProfitReport.total.revenue)}</td>
                          <td>{formatIQD(monthlyProfitReport.total.cost)}</td>
                          <td>
                            <b>{formatIQD(monthlyProfitReport.total.profit)}</b>
                            {monthlyProfitReport.total.missingQty > 0 && (
                              <span className="profit-estimate" title="يشمل قطعاً بلا تكلفة">*</span>
                            )}
                          </td>
                          <td>
                            {monthlyProfitReport.total.margin === null
                              ? '—'
                              : `${monthlyProfitReport.total.margin}%`}
                          </td>
                        </tr>
                      </tbody>
                    </table>
                  </div>
                  {monthlyProfitReport.total.missingQty > 0 && (
                    <p className="admin-empty">
                      * يشمل {formatCount(monthlyProfitReport.total.missingQty)} قطعة بلا تكلفة حُسبت إيراداتها دون تكلفة.
                    </p>
                  )}
                </>
              ) : (
                <p className="admin-empty">لا توجد طلبات مؤكدة أو مكتملة خلال الأشهر الستة الأخيرة.</p>
              )}
            </div>
            <div className="admin-panel">
              <div className="admin-panel-head">
                <div>
                  <h2>أصناف راكدة</h2>
                  <p>المنتجات المنشورة التي لديها مخزون ولم تُبَع خلال الفترة المختارة.</p>
                </div>
                <div className="funnel-head-actions">
                  <div
                    className="account-order-filters"
                    role="group"
                    aria-label="فترة تقرير الأصناف الراكدة"
                  >
                    <button
                      type="button"
                      className={stagnantRange === 30 ? 'is-active' : ''}
                      aria-pressed={stagnantRange === 30}
                      onClick={() => setStagnantRange(30)}
                    >
                      30 يوماً
                    </button>
                    <button
                      type="button"
                      className={stagnantRange === 60 ? 'is-active' : ''}
                      aria-pressed={stagnantRange === 60}
                      onClick={() => setStagnantRange(60)}
                    >
                      60 يوماً
                    </button>
                  </div>
                  {stagnantReport.length > 0 && (
                    <button type="button" className="button outline" onClick={exportStagnantCsv}>
                      تصدير التقرير
                    </button>
                  )}
                </div>
              </div>
              {stagnantReport.length ? (
                <div className="table-scroll">
                  <table className="orders-table">
                    <thead>
                      <tr>
                        <th>المنتج</th>
                        <th>رمز SKU</th>
                        <th>التصنيف</th>
                        <th>المخزون المتبقي</th>
                        <th>قيمة المخزون بالتكلفة</th>
                        <th>قيمة البيع المتوقعة</th>
                        <th>آخر بيع</th>
                      </tr>
                    </thead>
                    <tbody>
                      {stagnantReport.map((row) => (
                        <tr key={row.id}>
                          <td>{row.name}</td>
                          <td dir="ltr">{row.sku || '—'}</td>
                          <td>{row.category}</td>
                          <td>{formatCount(row.stock)}</td>
                          <td>{row.stockCost === null ? 'بلا تكلفة' : formatIQD(row.stockCost)}</td>
                          <td><b>{formatIQD(row.stockSale)}</b></td>
                          <td>
                            {row.lastSale
                              ? new Date(row.lastSale).toLocaleDateString('ar-IQ')
                              : 'لم تُبَع بعد'}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              ) : (
                <p className="admin-empty">
                  لا توجد أصناف راكدة خلال آخر {formatCount(stagnantRange)} يوماً.
                </p>
              )}
            </div>
            <div className="admin-panel">
              <div className="admin-panel-head">
                <div>
                  <h2>قيمة المخزون</h2>
                  <p>قيمة القطع المتوفرة حالياً بالتكلفة وبسعر البيع المتوقع من كل المنتجات المنشورة والمخفية.</p>
                </div>
                {inventoryValueRows.length > 0 && (
                  <button type="button" className="button outline" onClick={exportInventoryValueCsv}>
                    تصدير التقرير
                  </button>
                )}
              </div>
              {inventoryValueRows.length ? (
                <>
                  <div className="table-scroll">
                    <table className="orders-table">
                      <thead>
                        <tr>
                          <th>المنتج</th>
                          <th>رمز SKU</th>
                          <th>التصنيف</th>
                          <th>المخزون المتبقي</th>
                          <th>تكلفة القطعة</th>
                          <th>قيمة المخزون بالتكلفة</th>
                          <th>قيمة البيع المتوقعة</th>
                          <th>الهامش المحتمل</th>
                        </tr>
                      </thead>
                      <tbody>
                        {inventoryValueRows.map((row) => (
                          <tr key={row.id}>
                            <td>{row.name}</td>
                            <td dir="ltr">{row.sku || '—'}</td>
                            <td>{row.category}</td>
                            <td>{formatCount(row.stock)}</td>
                            <td>{row.unitCost === null ? 'بلا تكلفة' : formatIQD(row.unitCost)}</td>
                            <td>{row.stockCost === null ? 'بلا تكلفة' : formatIQD(row.stockCost)}</td>
                            <td><b>{formatIQD(row.saleValue)}</b></td>
                            <td>{row.possibleMargin === null ? '—' : formatIQD(row.possibleMargin)}</td>
                          </tr>
                        ))}
                        <tr className="profit-total-row">
                          <td><b>الإجمالي</b></td>
                          <td />
                          <td />
                          <td>{formatCount(inventoryValueTotals.stock)}</td>
                          <td />
                          <td>
                            <b>
                              {inventoryValueTotals.hasCost
                                ? formatIQD(inventoryValueTotals.stockCost)
                                : '—'}
                            </b>
                          </td>
                          <td><b>{formatIQD(inventoryValueTotals.saleValue)}</b></td>
                          <td>
                            {inventoryValueTotals.hasCost
                              ? formatIQD(inventoryValueTotals.margin)
                              : '—'}
                          </td>
                        </tr>
                      </tbody>
                    </table>
                  </div>
                  {inventoryValueTotals.missingCost > 0 && (
                    <p className="admin-empty">
                      {formatCount(inventoryValueTotals.missingCost)} منتج بلا تكلفة لم تُحسب قيمة مخزونه
                      بالتكلفة.
                    </p>
                  )}
                </>
              ) : (
                <p className="admin-empty">لا يوجد مخزون متوفر حالياً.</p>
              )}
            </div>
              </>
            )}
            {reportSection === 'customers' && (
              <>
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
          </>
        )}

        {tab === 'activity' && (
          <>
            <div className="admin-page-head">
              <div>
                <h1>سجل النشاط</h1>
                <p>سجل التغييرات الإدارية على المنتجات والطلبات والتصنيفات والإعدادات.</p>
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
                <p>بيانات المتجر والتوصيل والواجهة ومحتوى الصفحات.</p>
              </div>
            </div>
            <div className="account-order-filters admin-subtabs" role="group" aria-label="أقسام الإعدادات">
              <button
                type="button"
                className={settingsSection === 'store' ? 'is-active' : ''}
                aria-pressed={settingsSection === 'store'}
                onClick={() => setSettingsSection('store')}
              >
                المتجر والتوصيل
              </button>
              <button
                type="button"
                className={settingsSection === 'appearance' ? 'is-active' : ''}
                aria-pressed={settingsSection === 'appearance'}
                onClick={() => setSettingsSection('appearance')}
              >
                الواجهة الرئيسية
              </button>
              <button
                type="button"
                className={settingsSection === 'content' ? 'is-active' : ''}
                aria-pressed={settingsSection === 'content'}
                onClick={() => setSettingsSection('content')}
              >
                الصفحات والنصوص
              </button>
            </div>
            <form className="admin-panel settings-form" onSubmit={saveSettings}>
              <div className="admin-settings-group" hidden={settingsSection !== 'store'}>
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
                أرقام استلام التحويل المسبق
                <textarea
                  name="transfer_accounts"
                  rows={3}
                  defaultValue={settings.transfer_accounts || ''}
                  placeholder="مثال: زين كاش 0780xxxxxxx — فاست باي 0780xxxxxxx"
                />
                <small>تظهر للعميلة في إتمام الطلب عند اختيار «تحويل مسبق».</small>
              </label>
              <label>
                إعلان المتجر
                <input name="announcement" defaultValue={settings.announcement || ''} placeholder="رسالة تظهر أعلى الموقع" />
              </label>
              <label className="settings-check">
                <input type="checkbox" name="store_closed" defaultChecked={settings.store_closed === true} />
                إغلاق المتجر مؤقتاً
              </label>
              <label>
                رسالة إغلاق المتجر
                <input
                  name="store_closed_message"
                  defaultValue={settings.store_closed_message || ''}
                  placeholder="المتجر مغلق مؤقتاً، نعود قريباً."
                />
                <small>تظهر أعلى المتجر عند تفعيل الإغلاق، ويمنع الإغلاق الإضافة إلى الحقيبة وإتمام الطلب.</small>
              </label>
              </div>
              <div className="admin-settings-group" hidden={settingsSection !== 'appearance'}>
              <fieldset className="policy-settings hero-settings">
                <legend>الواجهة الرئيسية</legend>
                <small className="settings-note">
                  الحقول الفارغة تعرض العنوان والنص والصورة الحاليين.
                </small>
                <label>
                  عنوان الواجهة
                  <input
                    name="hero_title"
                    defaultValue={settings.hero_title || ''}
                    placeholder="فضة إيطالية عيار 925"
                  />
                  <small>يظهر كلماتٍ متتابعة بحركة الدخول نفسها.</small>
                </label>
                <label>
                  نص الواجهة
                  <textarea
                    name="hero_lead"
                    rows={3}
                    defaultValue={settings.hero_lead || ''}
                    placeholder="قلادات وخواتم وأساور وأطقم فضية. توصيل إلى جميع محافظات العراق والدفع عند الاستلام."
                  />
                </label>
                <label>
                  رابط صورة الواجهة
                  <input
                    name="hero_image_url"
                    dir="ltr"
                    value={heroImageDraft}
                    onChange={(e) => setHeroImageDraft(e.target.value)}
                    placeholder="/products/necklace-23.jpg"
                  />
                  <small>اتركيه فارغاً لاستخدام الصورة الحالية.</small>
                </label>
                <label>
                  أو ارفعي صورة جديدة
                  <input
                    type="file"
                    accept="image/jpeg,image/png,image/webp"
                    disabled={heroUploading}
                    onChange={(e) => {
                      const file = e.target.files?.[0];
                      if (file) void uploadHeroImage(file);
                    }}
                  />
                  <small>تُرفع الصورة إلى صور المنتجات ثم تُحفظ مع الإعدادات. JPG أو PNG أو WebP حتى 8 ميغابايت.</small>
                </label>
                {heroUploading && <span className="coupon-ok">جارٍ رفع الصورة...</span>}
                {heroUploadError && (
                  <span className="field-error" role="alert">
                    {heroUploadError}
                  </span>
                )}
                {heroImageDraft.trim() && (
                  <img
                    className="hero-settings-preview"
                    src={heroImageDraft.trim()}
                    alt="معاينة صورة الواجهة الرئيسية"
                    loading="lazy"
                    decoding="async"
                    width={420}
                    height={280}
                  />
                )}
              </fieldset>
              </div>
              <div className="admin-settings-group" hidden={settingsSection !== 'content'}>
              <fieldset className="policy-settings">
                <legend>نصوص السياسات</legend>
                <small className="settings-note">
                  كل سطر يُعرض كفقرة مستقلة في صفحة السياسات. الحقل الفارغ يعيد النص الافتراضي.
                </small>
                {policyTabs.map((tab) => (
                  <label key={tab.id}>
                    {tab.title}
                    <textarea
                      name={`policy_${tab.id}`}
                      rows={6}
                      defaultValue={
                        settings.policies?.[tab.id]?.trim() ||
                        [tab.title, ...tab.blocks.flatMap((b) => [b.heading || '', ...b.paragraphs])]
                          .filter(Boolean)
                          .join('\n')
                      }
                    />
                  </label>
                ))}
              </fieldset>
              <fieldset className="policy-settings faq-settings">
                <legend>الأسئلة الشائعة</legend>
                <small className="settings-note">
                  تظهر هذه الأسئلة في صفحة «الأسئلة الشائعة». القائمة الفارغة تعيد الأسئلة الافتراضية الحالية.
                </small>
                {faqDraft.map((row, index) => (
                  <div className="faq-editor-row" key={row.id}>
                    <label>
                      السؤال {formatCount(index + 1)}
                      <input
                        value={row.question}
                        onChange={(e) => updateFaqRow(row.id, { question: e.target.value })}
                      />
                    </label>
                    <label>
                      الجواب
                      <textarea
                        rows={2}
                        value={row.answer}
                        onChange={(e) => updateFaqRow(row.id, { answer: e.target.value })}
                      />
                    </label>
                    <div className="faq-editor-actions">
                      <button
                        type="button"
                        className="order-view"
                        disabled={index === 0}
                        onClick={() => moveFaqRow(row.id, -1)}
                      >
                        أعلى
                      </button>
                      <button
                        type="button"
                        className="order-view"
                        disabled={index === faqDraft.length - 1}
                        onClick={() => moveFaqRow(row.id, 1)}
                      >
                        أسفل
                      </button>
                      <button
                        type="button"
                        className="order-view"
                        onClick={() => removeFaqRow(row.id)}
                      >
                        حذف
                      </button>
                    </div>
                  </div>
                ))}
                <button type="button" className="button outline" onClick={addFaqRow}>
                  <Plus size={16} /> إضافة سؤال
                </button>
              </fieldset>
              </div>
              <div className="admin-settings-group" hidden={settingsSection !== 'appearance'}>
              <fieldset className="policy-settings">
                <legend>قسم «قصتنا» في الصفحة الرئيسية</legend>
                <small className="settings-note">
                  الحقول الفارغة تعرض العنوان والنص والصورة الحاليين.
                </small>
                <label>
                  عنوان القسم
                  <input
                    name="story_title"
                    defaultValue={settings.story_title || ''}
                    placeholder="فضة إسترلينية عيار 925"
                  />
                </label>
                <label>
                  نص القسم
                  <textarea
                    name="story_text"
                    rows={4}
                    defaultValue={settings.story_text || ''}
                    placeholder="اتركيه فارغاً لعرض النص الحالي"
                  />
                  <small>كل سطر يُعرض كفقرة مستقلة.</small>
                </label>
                <label>
                  رابط صورة القسم
                  <input
                    name="story_image_url"
                    dir="ltr"
                    defaultValue={settings.story_image_url || ''}
                    placeholder="/products/necklace-24.jpg"
                  />
                  <small>اتركيه فارغاً لاستخدام الصورة الحالية.</small>
                </label>
              </fieldset>
              <fieldset className="policy-settings banner-settings">
                <legend>بانرات الصفحة الرئيسية</legend>
                <small className="settings-note">
                  تظهر البانرات المفعّلة أسفل قسم البطل مباشرة في الصفحة الرئيسية. لكل بانر صورة وعنوان فرعي ورابط اختياري.
                </small>
                {bannersDraft.length === 0 && (
                  <p className="admin-empty">لا توجد بانرات بعد؛ أضيفي أول بانر.</p>
                )}
                {bannersDraft.map((row, index) => (
                  <div className="banner-editor-row" key={row.id}>
                    <div className="banner-editor-head">
                      <span>بانر {formatCount(index + 1)}</span>
                      <div className="faq-editor-actions">
                        <button
                          type="button"
                          className="order-view"
                          disabled={index === 0}
                          onClick={() => moveBannerRow(row.id, -1)}
                        >
                          أعلى
                        </button>
                        <button
                          type="button"
                          className="order-view"
                          disabled={index === bannersDraft.length - 1}
                          onClick={() => moveBannerRow(row.id, 1)}
                        >
                          أسفل
                        </button>
                        <button
                          type="button"
                          className="order-view"
                          onClick={() => removeBannerRow(row.id)}
                        >
                          حذف
                        </button>
                      </div>
                    </div>
                    <label>
                      رابط الصورة
                      <input
                        dir="ltr"
                        value={row.image_url}
                        onChange={(e) => updateBannerRow(row.id, { image_url: e.target.value })}
                        placeholder="/products/necklace-23.jpg"
                      />
                    </label>
                    <label>
                      أو ارفعي صورة
                      <input
                        type="file"
                        accept="image/jpeg,image/png,image/webp"
                        disabled={bannerUploading === row.id}
                        onChange={(e) => {
                          const file = e.target.files?.[0];
                          if (file) void uploadBannerImage(row.id, file);
                        }}
                      />
                      <small>JPG أو PNG أو WebP حتى 8 ميغابايت.</small>
                    </label>
                    {bannerUploading === row.id && <span className="coupon-ok">جارٍ رفع الصورة...</span>}
                    <label>
                      العنوان الفرعي
                      <input
                        value={row.title}
                        onChange={(e) => updateBannerRow(row.id, { title: e.target.value })}
                        placeholder="مثال: تشكيلة العيد"
                      />
                    </label>
                    <label>
                      الرابط (اختياري)
                      <input
                        dir="ltr"
                        value={row.link}
                        onChange={(e) => updateBannerRow(row.id, { link: e.target.value })}
                        placeholder="#shop أو https://..."
                      />
                    </label>
                    <label className="settings-check">
                      <input
                        type="checkbox"
                        checked={row.is_active}
                        onChange={(e) => updateBannerRow(row.id, { is_active: e.target.checked })}
                      />
                      إظهار البانر
                    </label>
                    {row.image_url.trim() && (
                      <img
                        className="banner-editor-preview"
                        src={row.image_url.trim()}
                        alt="معاينة البانر"
                        loading="lazy"
                        decoding="async"
                        width={360}
                        height={200}
                      />
                    )}
                  </div>
                ))}
                {bannerUploadError && (
                  <span className="field-error" role="alert">
                    {bannerUploadError}
                  </span>
                )}
                <button type="button" className="button outline" onClick={addBannerRow}>
                  <Plus size={16} /> إضافة بانر
                </button>
              </fieldset>
              </div>
              <button className="button dark">حفظ الإعدادات <Check size={17} /></button>
            </form>
          </>
        )}

        {editingCollection && (
          <div className="modal-scrim" onMouseDown={() => setEditingCollection(null)} role="presentation">
            <div
              className="admin-product-modal"
              ref={editingCollectionRef}
              role="dialog"
              aria-modal="true"
              aria-labelledby="edit-collection-title"
              data-lenis-prevent
              onMouseDown={(e) => e.stopPropagation()}
            >
              <button
                className="modal-close icon-btn"
                aria-label="إغلاق"
                onClick={() => setEditingCollection(null)}
              >
                <X size={20} />
              </button>
              <h2 id="edit-collection-title">
                {editingCollection.id ? 'تعديل المجموعة' : 'إضافة مجموعة'}
              </h2>
              <form onSubmit={saveCollection}>
                <div className="form-row">
                  <label>
                    عنوان المجموعة
                    <input name="title" required defaultValue={editingCollection.title} />
                  </label>
                  <label>
                    المعرّف (slug)
                    <input
                      name="slug"
                      required
                      dir="ltr"
                      pattern="[a-z0-9]+(-[a-z0-9]+)*"
                      defaultValue={editingCollection.slug}
                    />
                    <small>أحرف إنجليزية صغيرة وأرقام وشرطات.</small>
                  </label>
                </div>
                <label>
                  الوصف
                  <textarea name="description" rows={3} defaultValue={editingCollection.description || ''} />
                </label>
                <div className="form-row">
                  <label>
                    رابط صورة الغلاف
                    <input
                      dir="ltr"
                      value={collectionCoverDraft}
                      onChange={(e) => setCollectionCoverDraft(e.target.value)}
                      placeholder="/products/..."
                    />
                  </label>
                  <label>
                    ترتيب العرض
                    <input
                      name="sort_order"
                      type="number"
                      min="0"
                      max="9999"
                      step="1"
                      required
                      defaultValue={editingCollection.sort_order ?? 0}
                    />
                  </label>
                </div>
                <label>
                  أو ارفعي صورة الغلاف
                  <input
                    type="file"
                    accept="image/jpeg,image/png,image/webp"
                    disabled={collectionCoverUploading}
                    onChange={(e) => {
                      const file = e.target.files?.[0];
                      if (file) void uploadCollectionCover(file);
                    }}
                  />
                  <small>JPG أو PNG أو WebP حتى 8 ميغابايت.</small>
                </label>
                {collectionCoverUploading && <span className="coupon-ok">جارٍ رفع الصورة...</span>}
                {collectionCoverError && (
                  <span className="field-error" role="alert">
                    {collectionCoverError}
                  </span>
                )}
                {collectionCoverDraft.trim() && (
                  <img
                    className="collection-cover-preview"
                    src={collectionCoverDraft.trim()}
                    alt="معاينة غلاف المجموعة"
                    loading="lazy"
                    decoding="async"
                    width={320}
                    height={180}
                  />
                )}
                <label className="settings-check">
                  <input
                    type="checkbox"
                    name="is_active"
                    defaultChecked={editingCollection.is_active !== false}
                  />
                  مفعّلة في المتجر
                </label>
                <fieldset className="collection-products-picker">
                  <legend>منتجات المجموعة</legend>
                  <div className="collection-picker-add">
                    <select
                      aria-label="اختيار منتج لإضافته إلى المجموعة"
                      value={collectionProductPick}
                      onChange={(e) => setCollectionProductPick(e.target.value)}
                    >
                      <option value="">اختاري منتجاً لإضافته…</option>
                      {products
                        .filter((product) => !collectionItemsDraft.includes(product.id))
                        .map((product) => (
                          <option key={product.id} value={product.id}>
                            {product.name}
                          </option>
                        ))}
                    </select>
                    <button
                      type="button"
                      className="order-view"
                      disabled={!collectionProductPick}
                      onClick={addCollectionProduct}
                    >
                      إضافة
                    </button>
                  </div>
                  {collectionItemsDraft.length ? (
                    <div className="collection-picked-list">
                      {collectionItemsDraft.map((productId, index) => {
                        const product = products.find((item) => item.id === productId);
                        return (
                          <div className="collection-picked-row" key={productId}>
                            <span>{product?.name || 'منتج غير متاح'}</span>
                            <div className="faq-editor-actions">
                              <button
                                type="button"
                                className="order-view"
                                disabled={index === 0}
                                onClick={() => moveCollectionProduct(productId, -1)}
                              >
                                أعلى
                              </button>
                              <button
                                type="button"
                                className="order-view"
                                disabled={index === collectionItemsDraft.length - 1}
                                onClick={() => moveCollectionProduct(productId, 1)}
                              >
                                أسفل
                              </button>
                              <button
                                type="button"
                                className="order-view"
                                onClick={() => removeCollectionProduct(productId)}
                              >
                                إزالة
                              </button>
                            </div>
                          </div>
                        );
                      })}
                    </div>
                  ) : (
                    <p className="admin-empty">لم تُختَر منتجات بعد.</p>
                  )}
                </fieldset>
                <button className="button dark full" disabled={collectionBusy}>
                  {collectionBusy ? 'جارٍ الحفظ...' : 'حفظ المجموعة'} <Check size={17} />
                </button>
              </form>
            </div>
          </div>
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

        {priceDialogOpen && (
          <div
            className="modal-scrim"
            onMouseDown={() => {
              if (!priceBusy) setPriceDialogOpen(false);
            }}
            role="presentation"
          >
            <div
              className="admin-product-modal price-adjust-modal"
              ref={priceDialogRef}
              role="dialog"
              aria-modal="true"
              aria-labelledby="price-adjust-title"
              data-lenis-prevent
              onMouseDown={(e) => e.stopPropagation()}
            >
              <button
                className="modal-close icon-btn"
                aria-label="إغلاق"
                disabled={priceBusy}
                onClick={() => setPriceDialogOpen(false)}
              >
                <X size={20} />
              </button>
              <h2 id="price-adjust-title">تعديل الأسعار بنسبة</h2>
              <p className="price-adjust-count">
                سيُطبَّق التعديل على {formatCount(priceDialogProducts.length)} منتج محدد.
              </p>
              <div className="form-row">
                <label>
                  نوع التعديل
                  <select
                    value={priceDirection}
                    onChange={(e) => setPriceDirection(e.target.value as 'increase' | 'decrease')}
                  >
                    <option value="increase">زيادة</option>
                    <option value="decrease">نقصان</option>
                  </select>
                </label>
                <label>
                  النسبة (%)
                  <input
                    type="number"
                    min="1"
                    max="50"
                    step="1"
                    inputMode="numeric"
                    value={pricePercent}
                    onChange={(e) => setPricePercent(e.target.value)}
                  />
                </label>
              </div>
              {pricePercentValid && priceDialogProducts.length > 0 && (
                <div className="price-adjust-preview">
                  <b>
                    معاينة أول {formatCount(Math.min(3, priceDialogProducts.length))}{' '}
                    {priceDialogProducts.length === 1 ? 'منتج' : 'منتجات'}
                  </b>
                  {priceDialogProducts.slice(0, 3).map((product) => (
                    <div className="price-adjust-row" key={product.id}>
                      <span>{product.name}</span>
                      <span className="price-adjust-old">{formatIQD(product.price_iqd)}</span>
                      <b>
                        {formatIQD(adjustedPrice(product.price_iqd, priceDirection, parsedPricePercent))}
                      </b>
                    </div>
                  ))}
                </div>
              )}
              <p className="cost-margin-note">
                يُقرَّب السعر الجديد إلى أقرب 250 د.ع وبحد أدنى 1000 د.ع، ولا تتغير التكلفة ولا المخزون ولا سعر المقارنة.
              </p>
              <button
                type="button"
                className="button dark full"
                disabled={priceBusy || !pricePercentValid || !priceDialogProducts.length}
                onClick={() => void applyBulkPriceChange()}
              >
                {priceBusy ? 'جارٍ التعديل...' : 'تطبيق التعديل'}
              </button>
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
                <label>
                  التكلفة (د.ع) — اختياري
                  <input
                    name="cost"
                    type="number"
                    min="0"
                    step="1"
                    inputMode="numeric"
                    defaultValue={editing.cost_iqd ?? ''}
                    placeholder="تكلفة القطعة من المورد"
                  />
                  <small className="cost-margin-note">
                    {editing.cost_iqd !== null &&
                    editing.cost_iqd !== undefined &&
                    editing.price_iqd > 0
                      ? `الهامش الحالي: ${formatIQD(editing.price_iqd - editing.cost_iqd)} (${Math.round(((editing.price_iqd - editing.cost_iqd) / editing.price_iqd) * 100)}%)`
                      : 'تُستخدم التكلفة لحساب هامش الربح في التقارير فقط ولا تظهر للعميلات.'}
                  </small>
                </label>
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
                <div className="variant-editor">
                  <b>خيارات المنتج (المقاس، الوزن، اللون...)</b>
                  <span className="variant-editor-note">
                    لكل خيار مخزونه الخاص وسعره الاختياري. المنتجات التي لها أكثر من خيار يظهر للعميلة زر
                    اختيار الخيار قبل الإضافة إلى الحقيبة، ومجموع المخزون يُحسب تلقائياً من الخيارات.
                  </span>
                  {editingVariants.map((row, index) => (
                    <div className="variant-editor-row" key={row.id || `new-${index}`}>
                      <label>
                        اسم الخيار
                        <input
                          value={row.label}
                          maxLength={60}
                          onChange={(e) => updateVariantRow(index, { label: e.target.value })}
                          placeholder="مثال: 16 أو 18 سم"
                        />
                      </label>
                      <label>
                        السعر (اختياري)
                        <input
                          type="number"
                          min="0"
                          step="1"
                          inputMode="numeric"
                          value={row.price}
                          onChange={(e) => updateVariantRow(index, { price: e.target.value })}
                          placeholder="سعر المنتج"
                        />
                      </label>
                      <label>
                        المخزون
                        <input
                          type="number"
                          min="0"
                          step="1"
                          inputMode="numeric"
                          value={row.stock}
                          onChange={(e) => updateVariantRow(index, { stock: e.target.value })}
                        />
                      </label>
                      <button
                        type="button"
                        className="order-view"
                        aria-label={`حذف الخيار ${index + 1}`}
                        onClick={() => removeVariantRow(index)}
                      >
                        حذف
                      </button>
                    </div>
                  ))}
                  <button
                    type="button"
                    className="button outline"
                    onClick={() =>
                      setEditingVariants((rows) => [...rows, { label: '', price: '', stock: '0' }])
                    }
                  >
                    إضافة خيار
                  </button>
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
                          const upload = await compressImageFile(file);
                          const path = `${crypto.randomUUID()}-${upload.name.replace(/[^a-zA-Z0-9._-]/g, '-')}`;
                          const { error } = await supabase.storage
                            .from('product-images')
                            .upload(path, upload, { upsert: false, contentType: upload.type });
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
      {tab === 'products' &&
        catalogProducts.length > 0 &&
        createPortal(
          <div className="catalog-print" dir="rtl">
            <header className="catalog-head">
              <div>
                <img src={settings.logo_url || '/at-silver-logo.png'} alt={settings.store_name || 'AT SILVER'} />
                <h1>{settings.store_name || 'AT SILVER'}</h1>
              </div>
              <div className="catalog-meta">
                <h2>كتالوج المنتجات</h2>
                <p>تاريخ الطباعة: {new Date().toLocaleDateString('ar-IQ')}</p>
                <p>عدد القطع: {formatCount(catalogProducts.length)}</p>
              </div>
            </header>
            <div className="catalog-grid">
              {catalogProducts.map((p) => (
                <article className="catalog-card" key={p.id}>
                  <img src={imageUrl(p)} alt="" />
                  <h3>{p.name}</h3>
                  <p className="catalog-category">
                    {p.category?.name || categories.find((c) => c.id === p.category_id)?.name || ''}
                  </p>
                  <p className="catalog-sku" dir="ltr">{p.sku}</p>
                  <p className="catalog-price">
                    {settings.show_prices === true ? formatIQD(p.price_iqd) : PRICE_ON_REQUEST}
                  </p>
                </article>
              ))}
            </div>
          </div>,
          document.body,
        )}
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
  onPaymentUpdated,
  storeSettings,
}: {
  orders: any[];
  onStatus: (id: string, status: string) => void;
  onOrderUpdated?: (id: string, admin_note: string | null) => void;
  onPaymentUpdated?: (id: string, payment_status: string) => void;
  storeSettings?: StoreSettings | null;
}) {
  const labels = ORDER_STATUS;
  const [detail, setDetail] = useState<any>(null);
  const openDetail = (order: any) => setDetail(order);
  const [query, setQuery] = useState('');
  const [statusFilter, setStatusFilter] = useState('all');
  const [govFilter, setGovFilter] = useState('all');
  const [paymentFilter, setPaymentFilter] = useState('all');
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
  const paymentStatusLabel = (order: any) =>
    order.payment_status === 'paid'
      ? 'مدفوع'
      : order.payment_status === 'pending_transfer'
        ? 'بانتظار تأكيد التحويل'
        : 'عند الاستلام';
  const visible = orders
    .filter(
      (o) =>
        (statusFilter === 'all' || o.status === statusFilter) &&
        (govFilter === 'all' || String(o.governorate || '').trim() === govFilter) &&
        (paymentFilter === 'all' ||
          (paymentFilter === 'paid' && o.payment_status === 'paid') ||
          (paymentFilter === 'pending_transfer' && o.payment_status === 'pending_transfer') ||
          (paymentFilter === 'unpaid' &&
            o.payment_status !== 'paid' &&
            o.payment_status !== 'pending_transfer')) &&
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
      ['رقم الطلب', 'اسم العميلة', 'الهاتف', 'المحافظة', 'الإجمالي', 'الحالة', 'حالة الدفع', 'التاريخ'],
      ...visible.map((o) => [
        o.order_number,
        o.customer_name,
        o.phone,
        o.governorate,
        Number(o.total_iqd),
        labels[o.status]?.label || o.status,
        paymentStatusLabel(o),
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
          aria-label="تصفية حسب حالة الدفع"
          value={paymentFilter}
          onChange={(e) => setPaymentFilter(e.target.value)}
        >
          <option value="all">كل حالات الدفع</option>
          <option value="paid">مدفوع</option>
          <option value="pending_transfer">بانتظار تأكيد التحويل</option>
          <option value="unpaid">عند الاستلام</option>
        </select>
        <button
          type="button"
          className="order-view order-payment-clear"
          onClick={() => setPaymentFilter('all')}
          disabled={paymentFilter === 'all'}
        >
          مسح حالة الدفع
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
          onPaymentUpdated={onPaymentUpdated}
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
  onPaymentUpdated,
  storeSettings,
}: {
  order: any;
  onClose: () => void;
  onOrderUpdated?: (id: string, admin_note: string | null) => void;
  onPaymentUpdated?: (id: string, payment_status: string) => void;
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
  const [paymentStatus, setPaymentStatus] = useState<string>(order.payment_status || 'unpaid');
  const [paymentBusy, setPaymentBusy] = useState(false);
  const [paymentError, setPaymentError] = useState('');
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
  const waTrackLink = () => {
    const digits = String(order.phone || '').replace(/\D/g, '');
    const intl = digits.startsWith('964') ? digits : `964${digits.replace(/^0/, '')}`;
    const trackLink = `${window.location.origin}/track?order=${encodeURIComponent(order.order_number)}&phone=${encodeURIComponent(order.phone || '')}`;
    const text = `مرحباً ${order.customer_name}،\nيمكنك تتبّع طلبك رقم ${order.order_number} من ${invoiceStoreName} عبر هذا الرابط:\n${trackLink}`;
    return `https://wa.me/${intl}?text=${encodeURIComponent(text)}`;
  };
  const waReviewRequestLink = () => {
    const digits = String(order.phone || '').replace(/\D/g, '');
    if (!digits) return '';
    const intl = digits.startsWith('964') ? digits : `964${digits.replace(/^0/, '')}`;
    const items = Array.isArray(order.order_items) ? order.order_items : [];
    const uniqueProducts = new Map<string, { name: string; slug: string }>();
    for (const item of items) {
      const key = String(item.product_id || item.product_name || '');
      if (!key) continue;
      uniqueProducts.set(key, {
        name: item.product_name || item.products?.name || 'القطعة',
        slug: String(item.products?.slug || ''),
      });
    }
    const productList = Array.from(uniqueProducts.values());
    const single = productList.length === 1 ? productList[0] : null;
    const targetLink = single?.slug
      ? `${window.location.origin}/?product=${encodeURIComponent(single.slug)}`
      : `${window.location.origin}/reviews`;
    const itemsText = productList.length
      ? `القطع التي اشتريتها:\n${productList.map((item) => `• ${item.name}`).join('\n')}\n\n`
      : '';
    const text =
      `مرحباً ${order.customer_name}،\n` +
      `شكراً لثقتك بـ ${invoiceStoreName}. نتمنى أن تكون قطعك قد أعجبتك.\n` +
      `${itemsText}` +
      `يسعدنا أن تشاركينا تقييمك عبر هذا الرابط:\n${targetLink}`;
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
    order.payment_method === 'transfer' ? 'تحويل مسبق' : 'الدفع عند الاستلام';
  const paymentStatusLabel = (status: string) =>
    status === 'paid'
      ? 'مدفوع'
      : status === 'pending_transfer'
        ? 'بانتظار تأكيد التحويل'
        : order.payment_method === 'transfer'
          ? 'بانتظار الدفع'
          : 'عند الاستلام';
  const confirmPayment = async () => {
    if (!supabase || paymentBusy) return;
    setPaymentBusy(true);
    setPaymentError('');
    const now = new Date().toISOString();
    const { error } = await supabase
      .from('orders')
      .update({ payment_status: 'paid', paid_confirmed_at: now, updated_at: now })
      .eq('id', order.id);
    setPaymentBusy(false);
    if (error) {
      setPaymentError('تعذر تأكيد استلام المبلغ. حاولي مرة أخرى.');
      return;
    }
    setPaymentStatus('paid');
    onPaymentUpdated?.(order.id, 'paid');
    supabase
      .rpc('log_admin_event', {
        p_action: 'payment_confirmed',
        p_entity: 'order',
        p_entity_id: order.id,
        p_details: { order_number: order.order_number },
      })
      .then(() => undefined, () => undefined);
  };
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
            <div><span>طريقة الدفع</span><b>{paymentLabel}</b></div>
            <div><span>حالة الدفع</span><b>{paymentStatusLabel(paymentStatus)}</b></div>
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
              <span>
                {item.product_name}
                {item.variant_label ? ` — ${item.variant_label}` : ''} × {formatCount(Number(item.quantity))}
              </span>
              <b>{formatIQD(Number(item.line_total_iqd))}</b>
            </div>
          ))}
          {Number(order.discount_iqd) > 0 && (
            <div className="detail-line">
              <span>الخصم</span>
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
          {order.payment_method === 'transfer' && (
            <div className="order-payment-box">
              <h3>الدفع المسبق</h3>
              {order.payment_receipt_url ? (
                <a
                  className="order-receipt-link"
                  href={order.payment_receipt_url}
                  target="_blank"
                  rel="noreferrer"
                >
                  <img
                    src={order.payment_receipt_url}
                    alt="صورة إيصال التحويل"
                    loading="lazy"
                    decoding="async"
                    width={180}
                    height={240}
                  />
                  <span>فتح صورة الإيصال</span>
                </a>
              ) : (
                <p className="admin-empty">لم تُرفع صورة إيصال لهذا الطلب.</p>
              )}
              {paymentStatus === 'paid' ? (
                <p className="order-payment-paid" role="status">
                  <CheckCircle2 size={16} /> تم تأكيد استلام المبلغ
                  {order.paid_confirmed_at
                    ? ` — ${new Date(order.paid_confirmed_at).toLocaleString('ar-IQ')}`
                    : ''}
                </p>
              ) : (
                <button
                  type="button"
                  className="button dark full"
                  disabled={paymentBusy}
                  onClick={confirmPayment}
                >
                  {paymentBusy ? 'جارٍ التأكيد...' : 'تأكيد استلام المبلغ'}
                </button>
              )}
              {paymentError && (
                <p className="field-error" role="alert">{paymentError}</p>
              )}
            </div>
          )}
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
          {order.phone ? (
            <a
              className="button outline full order-wa-btn order-track-wa-btn"
              href={waTrackLink()}
              target="_blank"
              rel="noreferrer"
            >
              <MessageCircle size={16} /> إرسال رابط التتبع
            </a>
          ) : null}
          {order.status === 'delivered' && order.phone ? (
            <a
              className="button outline full order-wa-btn order-review-wa-btn"
              href={waReviewRequestLink()}
              target="_blank"
              rel="noreferrer"
            >
              <MessageCircle size={16} /> طلب التقييم عبر واتساب
            </a>
          ) : null}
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
                    <td>
                      {item.product_name}
                      {item.variant_label ? ` — ${item.variant_label}` : ''}
                    </td>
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
                <span>الخصم</span>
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
                <div>
                  <span>{order.payment_method === 'transfer' ? 'المبلغ المحوَّل مسبقاً' : 'مبلغ الدفع عند الاستلام'}</span>
                  <b>{formatIQD(Number(order.total_iqd))}</b>
                </div>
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
                        <td>
                          {item.product_name}
                          {item.variant_label ? ` — ${item.variant_label}` : ''}
                        </td>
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
  storeName,
  storePhone,
  onClose,
  onReorder,
}: {
  initialNumber: string;
  initialPhone: string;
  storeName: string;
  storePhone: string;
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

function FaqView({
  waLink,
  custom,
}: {
  waLink: (text: string) => string;
  custom?: { question: string; answer: string }[] | null;
}) {
  const [openIds, setOpenIds] = useState<string[]>([]);
  const toggle = (id: string) =>
    setOpenIds((ids) => (ids.includes(id) ? ids.filter((value) => value !== id) : [...ids, id]));
  const savedItems = (custom || [])
    .map((item) => ({
      question: String(item?.question || '').trim(),
      answer: String(item?.answer || '').trim(),
    }))
    .filter((item) => item.question && item.answer);
  const items = savedItems.length
    ? savedItems.map((item, index) => ({ ...item, id: `faq-${index}` }))
    : faqItems;
  return (
    <section className="faq-page" aria-labelledby="faq-title">
      <div className="faq-head">
        <h1 id="faq-title">الأسئلة الشائعة</h1>
      </div>
      <div className="faq-list">
        {items.map((item) => {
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

function PoliciesView({
  waLink,
  custom,
}: {
  waLink: (text: string) => string;
  custom?: Record<string, string> | null;
}) {
  const [active, setActive] = useState(policyTabs[0].id);
  const current = policyTabs.find((tab) => tab.id === active) || policyTabs[0];
  const customText =
    custom && typeof custom[current.id] === 'string' ? custom[current.id].trim() : '';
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
        {customText ? (
          <section className="policy-block">
            {customText
              .split(/\n+/)
              .filter((line) => line.trim())
              .map((line, index) => (
                <p key={index}>{line}</p>
              ))}
          </section>
        ) : (
          current.blocks.map((block, index) => (
            <section className="policy-block" key={`${current.id}-${index}`}>
              {block.heading ? <h3>{block.heading}</h3> : null}
              {block.paragraphs.map((paragraph, paragraphIndex) => (
                <p key={paragraphIndex}>{paragraph}</p>
              ))}
            </section>
          ))
        )}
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
  onAdd: (product: Product, qty?: number, variant?: ProductVariant | null) => void;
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
                onAdd={(variant) => onAdd(p, 1, variant)}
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
