import React, { useRef, useLayoutEffect, ReactNode } from 'react';
import { gsap, ScrollTrigger } from '../lib/motion';

interface RevealProps {
  children: ReactNode;
  className?: string;
}

/**
 * مكون لكشف العناصر بتأثير الحركة (Animation) عند التمرير (Scroll).
 */
function Reveal({ children, className }: RevealProps) {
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
          gsap.to(el, {
            y: 0,
            opacity: 1,
            duration: 0.75,
            ease: 'power3.out',
            overwrite: true,
            clearProps: 'transform'
          });
        },
      });

      return () => trigger.kill();
    });

    return () => mm.revert();
  }, []);

  return (
    <div ref={ref} className={className}>
      {children}
    </div>
  );
}

export default Reveal;
