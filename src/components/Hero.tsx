import React, { Fragment, useRef, useLayoutEffect } from 'react';
import { ArrowLeft } from 'lucide-react';
import { gsap, willPlayIntro, MOTION } from '../lib/motion';

interface HeroProps {
  onShop: () => void;
  onCategories: () => void;
  title?: string;
  lead?: string;
  image?: string;
}

const DEFAULT_TITLE = 'فضة إيطالية عيار 925';
const DEFAULT_LEAD =
  'قلادات وخواتم وأساور وأطقم فضية. توصيل إلى جميع محافظات العراق والدفع عند الاستلام.';

/**
 * واجهة البطل: دخول سينمائي (صورة بعنوان كلمات متتابعة)، منظر مائل خفيف
 * مرتبط بالتمرير، لمعة ضوئية معدنية واحدة على الصورة، ومؤشر تمرير أنيق.
 */
function Hero({ onShop, onCategories, title, lead, image }: HeroProps) {
  const ref = useRef<HTMLElement>(null);
  const customTitle = (title || '').trim();
  const customLead = (lead || '').trim();
  const customImage = (image || '').trim();
  const titleWords = customTitle.split(/\s+/).filter(Boolean);

  useLayoutEffect(() => {
    const root = ref.current;
    if (!root) return;

    const mm = gsap.matchMedia();

    mm.add('(prefers-reduced-motion: no-preference)', () => {
      const ctx = gsap.context(() => {
        // مقدمة الشعار تسبق البطل في أول زيارة بالجلسة فقط.
        const delay = willPlayIntro() ? MOTION.introDelay : 0;
        const tl = gsap.timeline({ defaults: { ease: 'power3.out' }, delay });

        const image = root.querySelector('.hero-media img');
        const words = root.querySelectorAll('.hero-title .hw');
        const lead = root.querySelector('.hero-lead');
        const actions = root.querySelector('.hero-actions');
        const stamp = root.querySelector('.hero-stamp');
        const scroll = root.querySelector('.hero-scroll');

        if (image) tl.from(image, { scale: 1.1, opacity: 0, duration: 2.2, ease: 'power2.out' }, 0);
        if (words.length) tl.from(words, { y: 34, opacity: 0, duration: 0.9, stagger: 0.09 }, 0.15);
        if (lead) tl.from(lead, { y: 18, opacity: 0, duration: 0.8 }, 0.45);
        if (actions)
          tl.from(actions.children, { y: 14, opacity: 0, duration: 0.7, stagger: 0.1 }, 0.6);
        if (stamp) tl.from(stamp, { opacity: 0, scale: 0.88, duration: 0.7 }, 0.75);
        if (scroll) tl.from(scroll, { opacity: 0, y: 10, duration: 0.7 }, 1.0);

        if (image) {
          // منظر مائل خفيف يرتبط بالتمرير ويتوقف مع خروج البطل.
          gsap.to(image, {
            yPercent: 10,
            ease: 'none',
            scrollTrigger: { trigger: root, start: 'top top', end: 'bottom top', scrub: true },
          });
        }
      }, root);

      return () => ctx.revert();
    });

    return () => mm.revert();
  }, [customTitle, customLead, customImage]);

  return (
    <section className="hero" id="home" ref={ref}>
      <div className="hero-media" aria-hidden="true">
        <picture>
          {customImage ? (
            <img src={customImage} alt="" width={1086} height={1448} />
          ) : (
            <>
              <source media="(max-width: 860px)" srcSet="/products/necklace-24.jpg" />
              <img src="/products/necklace-23.jpg" alt="" width={1086} height={1448} />
            </>
          )}
        </picture>
        <span className="hero-sheen" aria-hidden="true" />
      </div>
      <div className="hero-inner">
        <div className="hero-copy">
          <h1 className="hero-title" aria-label={customTitle || DEFAULT_TITLE}>
            {customTitle ? (
              titleWords.map((word, index) => (
                <Fragment key={`${word}-${index}`}>
                  {index > 0 ? ' ' : null}
                  <span className={`hw${index === titleWords.length - 1 ? ' hw-accent' : ''}`}>{word}</span>
                </Fragment>
              ))
            ) : (
              <>
                <span className="hw">فضة</span>{' '}
                <span className="hw">إيطالية</span>{' '}
                <span className="hw hw-accent">عيار 925</span>
              </>
            )}
          </h1>
          <p className="hero-lead">{customLead || DEFAULT_LEAD}</p>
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
      <div className="hero-scroll" aria-hidden="true">
        <span>مرري للأسفل</span>
        <i />
      </div>
    </section>
  );
}

export default Hero;
