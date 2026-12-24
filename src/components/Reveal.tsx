import React, { useRef, useLayoutEffect, ReactNode } from 'react';
import { gsap, ScrollTrigger } from '../lib/motion';

interface RevealProps {
  children: ReactNode;
  className?: string;
  /** نمط الكشف: up = صعود وتلاشي (الافتراضي)، scale = تكبير ناعم،
   *  mask = كشف بصري بقناع قصّ للصور، stagger = دخول متتابع لأبناء الحاوية. */
  variant?: 'up' | 'scale' | 'mask' | 'stagger';
}

/**
 * كشف العناصر عند التمرير عبر GSAP ScrollTrigger، مرة واحدة فقط،
 * مع ضبابية خفيفة في الكشف الافتراضي (مستوحى من Blur Fade في Magic UI)
 * وتعطيل كامل عند تفضيل تقليل الحركة.
 */
function Reveal({ children, className, variant = 'up' }: RevealProps) {
  const ref = useRef<HTMLDivElement>(null);

  useLayoutEffect(() => {
    const el = ref.current;
    if (!el) return;

    const mm = gsap.matchMedia();

    mm.add('(prefers-reduced-motion: no-preference)', () => {
      if (variant === 'stagger') {
        const items = Array.from(el.children) as HTMLElement[];
        gsap.set(items, { y: 26, opacity: 0 });
        const trigger = ScrollTrigger.create({
          trigger: el,
          start: 'top 88%',
          once: true,
          onEnter: () => {
            gsap.to(items, {
              y: 0,
              opacity: 1,
              duration: 0.6,
              ease: 'power3.out',
              stagger: 0.06,
              overwrite: true,
              clearProps: 'transform,opacity',
            });
          },
        });
        return () => trigger.kill();
      }

      if (variant === 'mask') {
        gsap.set(el, { clipPath: 'inset(0 0 100% 0)', y: 14 });
        const trigger = ScrollTrigger.create({
          trigger: el,
          start: 'top 85%',
          once: true,
          onEnter: () => {
            gsap.to(el, {
              clipPath: 'inset(0 0 0% 0)',
              y: 0,
              duration: 0.9,
              ease: 'power3.out',
              overwrite: true,
              clearProps: 'clipPath,transform',
            });
          },
        });
        return () => trigger.kill();
      }

      if (variant === 'scale') {
        gsap.set(el, { scale: 0.94, opacity: 0 });
        const trigger = ScrollTrigger.create({
          trigger: el,
          start: 'top 88%',
          once: true,
          onEnter: () => {
            gsap.to(el, {
              scale: 1,
              opacity: 1,
              duration: 0.7,
              ease: 'power3.out',
              overwrite: true,
              clearProps: 'transform,opacity',
            });
          },
        });
        return () => trigger.kill();
      }

      gsap.set(el, { y: 22, opacity: 0, filter: 'blur(5px)' });

      const trigger = ScrollTrigger.create({
        trigger: el,
        start: 'top 88%',
        once: true,
        onEnter: () => {
          gsap.to(el, {
            y: 0,
            opacity: 1,
            filter: 'blur(0px)',
            duration: 0.75,
            ease: 'power3.out',
            overwrite: true,
            clearProps: 'transform,opacity,filter',
          });
        },
      });

      return () => trigger.kill();
    });

    return () => mm.revert();
    // النمط ثابت لكل تركيب؛ الكشف مرة واحدة عند الدخول.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [variant]);

  return (
    <div ref={ref} className={className}>
      {children}
    </div>
  );
}

export default Reveal;
