import { gsap } from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';
import Lenis from 'lenis';

gsap.registerPlugin(ScrollTrigger);

let lenis: Lenis | null = null;

/*
 * لغة الحركة الموحدة للمتجر:
 * - البنية الأساسية: GSAP + ScrollTrigger + Lenis للحركة المرتبطة بالتمرير.
 * - تفاعلات صغيرة: CSS transitions/keyframes، وردود فعل فورية عبر Web Animations API.
 * - انتقالات الصفحات: View Transitions API عند توفرها، وإلا فلا انتقال.
 * - الشخصية: Premium/Elegance — بدون ارتداد، منحنى (0.4, 0, 0.2, 1)، مدد 180/420/700ms.
 */
export const MOTION = {
  ease: 'power3.out',
  easeElegant: 'power2.inOut',
  quick: 0.18,
  standard: 0.42,
  slow: 0.7,
  introDelay: 1.9,
} as const;

export function prefersReducedMotion(): boolean {
  return window.matchMedia('(prefers-reduced-motion: reduce)').matches;
}

/** هل تُشغَّل مقدمة الشعار؟ تعمل عند كل دخول للموقع، وتتوقف مع تفضيل تقليل الحركة. */
export function willPlayIntro(): boolean {
  return !prefersReducedMotion();
}

type ViewTransitionLike = {
  finished?: Promise<unknown>;
  ready?: Promise<unknown>;
  updateCallbackDone?: Promise<unknown>;
};

type ViewTransitionDocument = Document & {
  startViewTransition?: (updateCallback: () => void) => ViewTransitionLike | undefined;
};

/** انتقال صفحة عبر View Transitions API عند توفره؛ وإلا ينفّذ التغيير مباشرة. */
export function withViewTransition(update: () => void): void {
  if (prefersReducedMotion() || document.visibilityState !== 'visible') {
    update();
    return;
  }
  const doc = document as ViewTransitionDocument;
  if (typeof doc.startViewTransition === 'function') {
    let ran = false;
    const run = () => {
      if (ran) return;
      ran = true;
      update();
    };
    try {
      const transition = doc.startViewTransition(run);
      transition?.finished?.catch(() => {});
      transition?.ready?.catch(() => {});
      transition?.updateCallbackDone?.catch(() => {});
      return;
    } catch {
      run();
      return;
    }
  }
  update();
}

/** ضغط الترويسة عند التمرير + منظر مائل خفيف لصور القصص الموسومة بـ data-parallax. */
export function initScrollFx(): () => void {
  if (prefersReducedMotion()) return () => {};

  const header = document.querySelector('.site-header');
  const onScroll = () => {
    header?.classList.toggle('is-scrolled', window.scrollY > 12);
  };
  window.addEventListener('scroll', onScroll, { passive: true });
  onScroll();

  const parallaxes = gsap.utils.toArray<HTMLElement>('[data-parallax]');
  const tweens = parallaxes.map((img) =>
    gsap.to(img, {
      yPercent: 7,
      ease: 'none',
      scrollTrigger: {
        trigger: img.parentElement ?? img,
        start: 'top bottom',
        end: 'bottom top',
        scrub: true,
      },
    }),
  );

  return () => {
    window.removeEventListener('scroll', onScroll);
    tweens.forEach((tween) => {
      tween.scrollTrigger?.kill();
      tween.kill();
    });
  };
}

export function startSmoothScroll(): () => void {
  if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return () => {};

  lenis = new Lenis({ lerp: 0.1, smoothWheel: true, wheelMultiplier: 1 });
  lenis.on('scroll', () => ScrollTrigger.update());

  const raf = (time: number) => {
    lenis?.raf(time * 1000);
  };
  gsap.ticker.add(raf);
  gsap.ticker.lagSmoothing(0);
  document.documentElement.classList.add('lenis-active');

  if (document.fonts?.ready) {
    document.fonts.ready.then(() => ScrollTrigger.refresh());
  }

  return () => {
    document.documentElement.classList.remove('lenis-active');
    gsap.ticker.remove(raf);
    lenis?.destroy();
    lenis = null;
  };
}

export function scrollToSection(id: string) {
  const el = document.getElementById(id);
  if (!el) return;
  if (lenis) {
    lenis.scrollTo(el, { offset: -96, duration: 1.1 });
    return;
  }
  const reduce = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  el.scrollIntoView({ behavior: reduce ? 'auto' : 'smooth' });
}

export function scrollToTop() {
  if (lenis) {
    lenis.scrollTo(0, { immediate: true });
    return;
  }
  window.scrollTo(0, 0);
}

export { gsap, ScrollTrigger };
