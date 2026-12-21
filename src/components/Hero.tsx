import React, { useRef, useLayoutEffect } from 'react';
import { ArrowLeft } from 'lucide-react';
import { gsap } from '../lib/motion';

interface HeroProps {
  onShop: () => void;
  onCategories: () => void;
}

/**
 * مكون الـ Hero الرئيسي مع تأثيرات الحركة (Animations) باستخدام GSAP.
 */
function Hero({ onShop, onCategories }: HeroProps) {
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

export default Hero;
